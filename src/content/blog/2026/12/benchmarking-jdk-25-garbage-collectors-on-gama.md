---
title: 'Benchmarking every JDK 25 garbage collector on GAMA simulations'
description: "I expected ZGC to win. Parallel did, and the G1 tuning we shipped came out slower than no tuning at all. Here are 3,090 runs."
#startDate: '2026-10-23'
pubDate: '2026-12-21'
toc: true
tags:
  - java
  - gama
  - benchmark
  - github actions
publish: true
---

In October I read a couple of articles on the new garbage collectors of [JDK 25](https://openjdk.org/projects/jdk/25/) (the current LTS version), and I wanted to test if the new low-pause collectors ([ZGC](https://wiki.openjdk.org/spaces/zgc/overview), [Shenandoah](https://wiki.openjdk.org/spaces/shenandoah/overview)) were a free upgrade over [Garbage-First (G1)](https://en.wikipedia.org/wiki/Garbage-first_collector), the default. I work on the [GAMA Platform](https://gama-platform.org), a Java desktop application that runs agent simulations, and it behaves a lot like a video game: the simulation(s) has to run as fast as possible while its windows redraw Java2D or OpenGL views every cycle. So I benchmarked every collector the JDK ships, plus a pile of variants, on various real GAMA simulations.

Spoiler: the new collectors lost, on speed *and* on memory for computer use. Even more surprising, the older throughput collector, Parallel, won, and the G1 tuning we had been shipping for years was slower than plain G1 with no tuning at all. GAMA now ships with Parallel in its latest [2026-12](https://github.com/gama-platform/gama/releases/2026.12.1) version.

> [!NOTE]
> I develop GAMA as one of the core developers of the platform, but I'm not (not even remotely) a JVM engineer. The numbers are measured; the explanations of *why* are my educated guesses. If you know better, please tell me and I'll update the post 😀

## What GAMA asks of a garbage collector

For the Java people, and other curious folks who have never heard of it: GAMA is a modelling and simulation platform for [*agent-based models*](https://en.wikipedia.org/wiki/Agent-based_model), where you simulate a system by simulating each of its individuals (people in an epidemic, cars in a city, ants looking for food) and study the emerging patterns from the interaction of those agents. It's an [Eclipse RCP](https://en.wikipedia.org/wiki/Rich_Client_Platform) application, so it looks like an IDE: you write a model in GAML, a custom programming language built with [Xtext](https://eclipse.dev/Xtext/), and you run it in that same software.

What matters for the garbage collector:

- The editor itself is light. The heavy part is the simulation, plus its displays: [SWT](https://en.wikipedia.org/wiki/Standard_Widget_Toolkit) windows and OpenGL views (through [JOGL](https://jogamp.org/jogl/www/)) that redraw the agents and maps at every cycle, and charts drawn in Java2D by [JFreeChart](https://www.jfree.org/jfreechart/).
- A simulation runs in *cycles*. At each cycle, every agent (potentially thousands of them) runs its behaviour: move, look at its neighbours, change state. Each agent is a Java object, and every step creates a lot of small, short-lived objects (points, lists, intermediate results) that are garbage by the next cycle.
- For reproducibility, each simulation runs on a single thread and each agent is executed, by default, in sequence within that thread, in the same order each cycle.
- GAMA can also run *headless*, without a GUI, for batch experiments: many simulations of the same model with different parameters, in parallel threads, on a server or a cluster.
- We bundle a JDK in the release for simpler deployment ([Eclipse Temurin® JDK](https://adoptium.net)), so the collector and its flags are ours to choose. Users don't have to touch anything.

> [!NOTE]
> A quick glossary for the rest of the post:
> - A [*garbage collector*](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) (*GC*) frees the memory of objects no longer in use.
> - A *stop-the-world pause* (*STW*) is when the collector freezes every application thread to do its work.
> - **Serial** and **Parallel** stop the world for each collection, with one thread or with all of them. **G1**, the [default since Java 9](https://openjdk.java.net/jeps/248), does part of its work concurrently to keep pauses short. **ZGC** and **Shenandoah** do almost everything concurrently, with pauses of a few milliseconds at most.
> - [**Epsilon**](https://openjdk.org/jeps/318) never frees anything. It's a reference point: the program runs until the heap memory is full, with zero GC work.

The two articles that started it: Huseyin Babal's [hands-on worksheet on GC logs](https://huseyinbabal.dev/posts/java-gc-log-check-it-yourself/) and a [G1 vs ZGC vs Shenandoah deep dive](https://github.com/umeshkvguptha/jvm-garbage-collection-guide/blob/main/G1GCvsZGCvsShenandoahGC.MD) (plus a few other posts whose links I lost). To be clear, none of them promises that ZGC is faster, but they all got me curious about the collectors that exist. The deep dive even quotes a 5 to 10% throughput cost against G1. But the "almost no pauses" promise... 😍

I was hoping for two things for GAMA: more CPU time for the simulation since it would stop less, and maybe a bit less RAM usage.

## The benchmark

### Six models, two ways to run them

I took six basic models from GAMA's own library each stressing different part of the GC and scaled them up so it has real work to do:

| Model | What it stresses | Number of agents (size) | Max cycles (duration) |
|---|---|---|---|
| Boids | flocking, neighbour queries | 1,200 birds | 500 |
| Particle Life | parallel `ask` (agents run on several threads) | 1,200 particles | 300 |
| Predator-Prey | constantly creating/destroying agents | 8,000 prey, 400 predators | 800 |
| Ant Foraging | agents interacting with a big grid of cells | 5,000 ants, grid 400 cells wide | 600 |
| Traffic & Pollution | routing on a road graph network | 8,000 people | 800 |
| Luneray flu | an epidemic with distance checks | 5,000 people | 300 |

Each model runs in two scenarios:

- **One simulation per JVM**: the interactive case, close to someone running a model in the GUI.
- **Batch**: 12 simulations of the model in one JVM, 4 at a time and 3 waves in a row, each with its own seed (40% of the cycles each). The collector runs with simulations on every core, and later simulations start after a model reload, on a heap full of the previous ones' garbage.

A small probe injected in each model writes a machine's timestamp at every cycle (simulation step). From it I get the *simulation time* (startup and model compilation excluded) and the *p99 cycle time*: the duration of the slowest 1% of cycles, the simulation's frame time. The JVM's own logs give the pauses, and the OS gives CPU time and peak memory.

### 35 configurations

I wasn't sure what to test, so I ran every collector shipped in Java HotSpot 25, with the variants I could think of:

| Family | Variants |
|---|---|
| Serial | • default |
| Parallel | • default<br>• with [compact object headers](https://openjdk.org/jeps/519) (new in JDK 25) |
| G1 | • default<br>• the two tunings GAMA shipped (GUI and headless)<br>• pause goals of 50 and 500 ms<br>• a fixed pre-touched heap<br>• compact headers |
| ZGC | • default<br>• a soft heap target<br>• 2 concurrent threads<br>• compact headers |
| Shenandoah | • default<br>• compact<br>• generational (new in JDK 25)<br>• generational with compact headers<br>• passive (stop-the-world only) |
| Heap sweep | • G1, Parallel, ZGC and generational Shenandoah with half and double the heap |
| OpenJ9 | • 6 policies on IBM's [Semeru](https://github.com/ibmruntimes/semeru25-binaries) 25, as a side track |
| No GC | • Epsilon<br>• OpenJ9's `nogc` |

The base heap is 8 GB (`-Xmx8g`). The other JVM arguments come from the shipped `Gama.ini`, minus its GC flags.

### Benchmarking on GitHub Actions

All of this is automatically deployed with a (pretty) simple Python script that downloads the GAMA release with its embedded JDK, prepares the models, runs everything, and writes a report. It's on GitHub here: [RoiArthurB/GAMA-GC-Benchmark](https://github.com/RoiArthurB/GAMA-GC-Benchmark).

If you're used to benchmarking applications, seeing Github Actions here should make you discard all of my work below. But hear me out:

I ran it on GitHub Actions, because (1) free runners give me far more machine-hours than I have available, (2) free runners aren't the same which better represent the compute/end-users diversity we're developping the application for and (3) it's free. Finally, the goal wasn't to get perfect numbers, but an idea of how GC algorithm would impact this specific application and if we could get some gain simply changing it in the shipped version. So please follow how it paid off.

As I said, runner VMs aren't all the same: across my jobs I got six different CPU models[^cpu]. So each job takes one model and one repetition, and runs **all 35 configurations on the same VM**, one after the other, in shuffled order. Every result is then divided by the plain-G1 run of the same job before anything gets averaged, so hardware differences (pretty much) cancel out[^1].

The two runs (late October 2026, on public-repo runners with 4 vCPUs and 16 GB of RAM) gave:

- 30 jobs for the single-simulation scenario and 60 for the second run (single and batch), all successful;
- 3,090 runs in total: 10 repetitions per model for one simulation, 5 for batch;
- jobs of 27 minutes to a bit over 4 hours each.

## The results

Every number from here on is relative to plain G1 on the same VM, averaged over the six models (a geometric mean, for the statistics fans). Below zero means better than G1.

### Speed: the oldies win

<figure>
    <img src="/images/2026/12/jdk25-gc-benchmark-gama-time.webp" alt="Bar chart of simulation time versus plain G1 for 11 configurations, for one simulation and for batch runs" />
    <figcaption>Left is faster. Spot the collectors with "concurrent" in their marketing.</figcaption>
</figure>

Serial, the oldest and simplest collector of the bunch, is the fastest for a single simulation (ie. all the work on a single thread), 7% ahead of G1. In batch, Parallel takes the lead with a 10% gain, while Serial falls behind G1 (one GC thread for four simulations, more on that later). And every concurrent collector is slower than G1 in both scenarios: ZGC by 5 to 19% depending on the variant, Shenandoah by 4 to 29%, and even 52% for its compact mode in batch 😬

Here's the configurations breakdown, best of each row in bold:

| vs plain G1 | Serial | Parallel | G1 | G1, GAMA's GUI tuning | ZGC | Shenandoah (gen.) |
|---|---|---|---|---|---|---|
| Time, one simulation | **−7%** | −2% | 0% | +8% | +11% | +13% |
| Time, batch | +2% | **−10%** | 0% | +2% | +7% | +18% |
| p99 cycle, one simulation | **−9%** | +4% | 0% | +14% | +30% | +34% |
| p99 cycle, batch | −3% | **−17%** | 0% | 0% | +18% | +35% |
| Peak memory, one simulation | **×0.43** | ×1.42 | ×1 | ×2.23 | ×5.73 | ×5.73 |
| Peak memory, batch | **×0.75** | ×1.05 | ×1 | ×1.23 | ×2.33 | ×2.40 |

Playing with the heap size or the compact object headers moves things by a few percent, never enough to reshuffle this ranking[^coh]. Model reloads didn't change much either[^waves].

### Smoother? Not even

<figure>
    <img src="/images/2026/12/jdk25-gc-benchmark-gama-p99.webp" alt="Bar chart of the p99 cycle time versus plain G1 for 11 configurations" />
    <figcaption>The low-pause collectors have the worst slow cycles.</figcaption>
</figure>

ZGC and Shenandoah are built to cut pauses, so I expected them to give at least smoother simulations. With their default settings, their slowest cycles are 18 to 35% *slower* than G1's. The way I understand it, a GAMA cycle lasts from tens to hundreds of milliseconds, so saving a 10 ms pause doesn't help much if every cycle runs 10% slower in the meantime.

### A thirst for RAM

<figure>
    <img src="/images/2026/12/jdk25-gc-benchmark-gama-memory.webp" alt="Bar chart of peak memory versus plain G1, log scale" />
    <figcaption>ZGC and Shenandoah exhausting the 8 GB JVM's memory cap.</figcaption>
</figure>

Memory is where it hurts the most: ZGC and Shenandoah grow their heap close to the 8 GB JVM's memory cap, almost 6 times what G1 uses for a single simulation. You can ask ZGC to aim lower with a soft heap target (×1.76 instead of ×5.73), but then it gets 19% slower than G1 in batch. At the other end, Serial uses less than half of G1's memory in its best case.

### Pauses were never the problem

To see what's going on, here is Boids with one simulation (median of 10 runs):

| Collector | Sim time | Total STW | Longest pause | CPU time | Peak memory |
|---|---|---|---|---|---|
| Serial | 55.9 s | 3,443 ms | 71 ms | **74 s** | **349 MB** |
| Parallel | **54.3 s** | 678 ms | 48 ms | **74 s** | 1,030 MB |
| G1 | 61.6 s | 818 ms | 11 ms | 82 s | 962 MB |
| ZGC | 73.5 s | **19 ms** | 5 ms | 100 s | 7,639 MB |
| Shenandoah (gen.) | 69.5 s | 21 ms | **2 ms** | 95 s | 7,558 MB |

ZGC stops the simulation for 19 ms in a whole run. G1 stops it about 40 times longer, and still finishes 12 seconds earlier. Serial freezes everything for almost 3.5 seconds and beats both of them. 🤷 Next to those gaps in run time, the pauses are a rounding error, so whatever slows the simulation down happens while it's running.

The CPU column gives a hint: ZGC burns 100 s of CPU time for the work Parallel does in 74 s. On a 4-core runner, all the CPU time a concurrent collector spends in its own threads is taken from the simulation.

### Shenandoah, without the concurrency

Shenandoah has a *passive* mode that turns off all its concurrent work and does everything in stop-the-world pauses. It ended up being the closest thing I have to a controlled experiment: same collector, with the concurrency switched off. And it jumps from the bottom of the ranking to the top, 6% faster than G1 for one simulation and 9% in batch, close to Parallel. In exchange, its pauses can last up to half a second, and it gets the worst p99 cycle time of all the HotSpot configurations (+64%). So the concurrency is what costs most of the throughput, and moving all the work into pauses brings back the stutters.

### Not collecting isn't free either

Epsilon never frees anything, so it only runs until the heap is full: 10 cycles of Boids, 21 of Ant Foraging and 113 of flu in my setup. I compared every collector with Epsilon over those first cycles only. On Boids, no GC is the fastest, as you would expect: Parallel is 6% slower, G1 20% and ZGC 23%. 

I expected everything to be slower than no-GC runs (as it's purely bursting simulation compute), but on Ant Foraging, G1 is **14% faster** than no GC at all, and Serial 12% faster. 🤯

My guess (helped with LLM) is that G1 and Serial keep reusing a small young generation, so the memory they just wrote is still in the CPU caches, while Epsilon writes every new object to memory it has never touched. On a grid-heavy model like Ant Foraging, collecting then costs less than the cache misses of not collecting. I even pre-touched Epsilon's whole heap at startup to rule out page faults, and it still lost. 🤷

## The G1 tuning we shipped came from Minecraft (I think)

GAMA used to ship G1 with some JVM tuning, in two places: `Gama.ini` for the GUI, and the headless launcher. Both turned out slower than G1 with no flags at all: 8% slower for one simulation and 2% in batch, with 2.2 and 3.3 times the memory. On Ant Foraging, the GUI tuning was even 46% slower, and the headless one 53%.

From what I remember, a collaborator took these flags from a Minecraft server configuration about five years ago, and the headless ones confirm it. They open exactly like [PaperMC Aikar's flags](https://docs.papermc.io/paper/aikars-flags), the usual JVM tuning for Paper servers:

```ini
-XX:+ParallelRefProcEnabled
-XX:MaxGCPauseMillis=200
-XX:+UnlockExperimentalVMOptions
-XX:+DisableExplicitGC
-XX:+AlwaysPreTouch
-XX:G1HeapWastePercent=5
```

These flags are made for a game server on a dedicated machine: it starts with `-Xms` equal to `-Xmx` and pre-touches its whole heap, so it never stalls when a player joins. A desktop app is pretty much the opposite case, and the benchmark points at that big pre-touched heap: G1 with a fixed, pre-touched 8 GB heap (`g1-fixed`) is 10% slower than plain G1, the worst of the G1 family, while G1 with half the heap runs as fast as the default. Great flags for Minecraft, not so much for us[^minecraft].

## Why Parallel won (my educated guess)

If you leave aside passive Shenandoah and its half-second pauses, Parallel is the only collector ahead of G1 in both scenarios:

- Serial is great for a single simulation (−7%, half the memory), but it collects with only one thread. In batch, four simulations wait for it: on Boids, it stopped the world for 34 seconds in total, against 1.8 seconds for Parallel. In the end, it's 2% slower than G1.
- Parallel is close to Serial for one simulation (−2% on average, and even faster than Serial on Boids, Particle Life and flu), and the clear winner in batch with 10% less time and a 17% better p99 cycle time.

Here is how I (and my LLM) understand it, and again, corrections are welcome:

G1 keeps its pauses short by doing part of its work while the application runs. For that, it has to keep track of every reference the application writes, with a *write barrier*: a few extra instructions the JIT compiler adds to every reference write in the program. According to [JEP 522](https://openjdk.org/jeps/522), G1's write barrier is about 50 x64 instructions, against 3 for Parallel. And a GAMA simulation is thousands of agents updating their location, their neighbours and their lists at every cycle, so it writes *a lot* of references. ZGC and Shenandoah go even further, with barriers on reads too, and their own threads running next to the simulation.

Parallel does none of that while the simulation runs. When the heap is full, it stops everything and cleans up with all the cores at once. Its pauses are longer (about 50 ms at most for one simulation, against 10 to 45 ms for G1), but there are fewer of them, and for one simulation they even add up to less total pause time than G1's on all six models. So in our case, G1's many micro-stops cost more than Parallel's few big ones.

Funnily enough, Parallel was the slowest collector in Babal's run. I don't think it contradicts my results: his test program on an M4 Max isn't GAMA on a 4-vCPU runner, and "measure it on your own app" is the whole point of his article.

> [!NOTE]
> JDK 26 includes JEP 522, which shrinks G1's write barrier from about 50 to about 12 instructions, with 5 to 15% throughput gains on reference-heavy workloads according to [Inside Java](https://inside.java/2026/06/09/jdk-26-performance-improvements/). GAMA ships the JDK 25 LTS, so we don't get it yet. I'll rerun the benchmark when the next LTS lands.

## Side track: OpenJ9

I also threw IBM's Semeru 25 (OpenJ9) into the mix out of curiosity, since OpenJ9 is an Eclipse project like the platform GAMA is built on. We won't ship it though: we already bundle Temurin, which also comes from Eclipse.

Every OpenJ9 policy was slower than HotSpot's G1 for one simulation, from 15% (gencon) to 76% (metronome). OpenJ9 also brings its own JIT compiler, so that gap measures JIT and GC together. It does win on memory, with gencon using about a third of G1's.

As a bonus, the metronome policy (a real-time collector) corrupted GAMA's heap: a `static final` field read `null`, and an object pool handed back a `Double` instead of a set. It happened on my laptop first, then in 25 of the 30 batch runs on GitHub, with Semeru 25.0.4.15.

## What's in GAMA now

Since [GAMA 2026.11.0 alpha](https://github.com/gama-platform/gama/releases/tag/2026.11.0), both the GUI and the headless version run on Parallel GC. Goodbye Minecraft tuning! Now, the memory and GC part of the JVM arguments fits in two lines:

```ini
-Xms4G -Xmx16G
-XX:+UseParallelGC
```

Keep in mind that these results come from 4-vCPU runners, headless. On a desktop with 16 cores or more, the concurrent collectors have spare cores to work with, and that could narrow the gap. I didn't measure it, so I can't exactly tell, but empirical testing from various developers on various OS gave similar or little better performances. Parallel's pauses are longer than G1's (about 50 ms at most for one simulation, up to 200 ms in batch), so a fast model with a light display might stutter a bit more. On our six models though, its p99 cycle time stayed within 4% of G1's for one simulation, and was 17% better in batch.

*Bref*, I expected the shiny concurrent collectors to give GAMA some free speed, and they took some instead. Parallel GC, the good old throughput collector around since Java 1.4, runs our simulations about 10% faster in batch, and the G1 tuning we borrowed from Minecraft is gone for good. The script is [on GitHub](https://github.com/RoiArthurB/GAMA-GC-Benchmark) if you want to reuse it to test your own application 😉

<!-- --- -->

[^cpu]: Which is actually a good thing for this benchmark: instead of one perfect CPU that outperforms most real hardware, I get a mix of machines, so the averages should be closer to what people actually run GAMA on.

[^1]: It's not rigorous, but it's good enough to tell what's better and what's worse.

[^coh]: Compact object headers shrink every object header from 96 or 128 bits down to 64, which sounded perfect for an app made of small objects. Here they were neutral to slightly negative for one simulation: Parallel −1% with them, G1 +3%, ZGC +3%.

[^waves]: In batch, I compared the mean cycle time of the last wave of simulations against the first one. Over the six models, the median ratio stays between 0.96 and 1.03 for every collector, so later simulations don't suffer from running on a heap that went through a model reload.

[^minecraft]: To be fair to my colleague, GAMA shipped an older JDK five years ago, and G1 has changed a lot since. These flags may well have been a good idea at the time; we just never (re-)measured them until now.