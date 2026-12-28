---
title: "Running LLMs with OpenVINO Model Server on my ThinkPad's iGPU or NPU"
description: "My new testing of OpenVINO. It's now simple and better throughput than llama's SYCL."
#startDate: '2026-12-15'
pubDate: '2026-12-29'
toc: true
tags:
  - LLM
  - intel
  - openvino
  - npu
publish: true
---

My ThinkPad has an Intel Ultra 7 255H, which consists of a CPU, an iGPU (Intel Arc 140T) and an NPU, the last one is a small low-power AI chip that's never used. Since I like to run LLMs, I wanted to try it out and see how well it can run small models. The targeted use-case is to get a small agent which could browse my local [Obsidian](https://obsidian.md/) vault (ideally without killing my computer). I did some tests about a month ago, and [OpenVINO was slower than my llama.cpp SYCL on this same laptop](/blog/2026/11/trying-openvino-arc-igpu/), so I went back in December 2026 with Intel's other way in (and simpler way): *OpenVINO Model Server*.

No suspense: the NPU runs [LFM3-1.7B int4](https://huggingface.co/OpenVINO/LFM3-1.7B-int4-gq-ov) at about *24 tok/s*, about the same as SYCL on the iGPU while leaving my CPU and GPU free. But set its maximum prompt size above 7,168 tokens and it breaks: it hallucinates a completely different prompt, even for a short question ([bug reported](https://github.com/openvinotoolkit/openvino/issues/41292)). The surprise came from the same server on the iGPU: LFM3 decodes at about *35 tok/s* there, against 24 with SYCL, and barely slows down up to 32k tokens of context.

> [!NOTE]
> <a href="https://docs.openvino.ai/" target="_blank" rel="noopener noreferrer"><img src="/images/2026/11/openvino-arc-igpu-llama-cpp-OpenVINO_logo.webp" alt="OpenVINO logo" style="box-shadow: none;"></a>
>
> [*OpenVINO Model Server*](https://github.com/openvinotoolkit/model_server) (or *OVMS* for short) is Intel's ready-made server for OpenVINO, similar to llama-server or (to a larger extent) Ollama[^1]. It ships as a Docker image, exposes an OpenAI-compatible API, and downloads pre-converted models (more on that later) from the [OpenVINO organisation on Hugging Face](https://huggingface.co/OpenVINO) with a single `--source_model` flag. Last time, OpenVINO GenAI was a Python library I would have had (and mostly failed) to wrap myself. OVMS is the batteries-included version, which is what I'm looking for.

<figure>
    <img src="/images/2026/12/openvino-model-server-npu-igpu-ovms-diagram.webp" alt="OpenVINO Model Server stack diagram" />
    <figcaption>OpenVINO Model Server (OVMS) stack diagram</figcaption>
</figure>

> DISCLAIMER
>
> Like last time: I'm not a professional, especially on OpenVINO that I'm discovering, and I'm sure I did things wrong. If you know better, please correct me, the goal is for all of us to learn :)

## The setup

The same work laptop as in [my previous OpenVINO post](/blog/2026/11/trying-openvino-arc-igpu/), so the short version:

| Component | |
|---|---|
| Laptop | ThinkPad E16 Gen 3 |
| CPU | Intel Core Ultra 7 255H (Arrow Lake-H, 6P + 8E + 2LP cores) |
| GPU | Intel Arc 140T (integrated) |
| NPU | Intel AI Boost (NPU 3720), firmware `vpu_37xx` 20261028 |
| RAM | 48 GiB DDR5 (16 + 32 GiB, 5200 MT/s) |
| OS | EndeavourOS, `xe` GPU driver |
| Server | `openvino/model_server:weekly` (OVMS and OpenVINO 2027.0.0) |

What I wanted, roughly in order:

1. Put the NPU to work: there's a built-in *AI* chip on my laptop and I want to run a local model. That's what it's there for!
2. A small (as big as possible, but it's not a dedicated GPU so I'm realistic), always-on model for an agent that can search internet or my Obsidian vault (3,000+ notes).
3. The *"impossible trio"*: about 16~32k tokens of context, a model smart enough to chain tool calls, and fast (20+ tokens/second).
4. Something simple to install/deploy and maintain: one `docker run`, no custom builds.
5. A solution not killing (on battery, thermal and resources) my laptop so that I can still use it while the LLM runs.

> [!NOTE]
> Some useful vocabulary:
> - *Prefill*: reading the prompt. It decides the *time to first token* (*TTFT*), the wait before anything shows up.
> - *Decode*: writing the answer, one token at a time. The usual "tok/s".

## Try 1: CPU, GPU and NPU all at once

All this exploration started with a simple question: is there a runner made for Intel iGPUs, the way Strata targets big MoE models on discrete GPUs? Digging around led me to OVMS and to OpenVINO's `HETERO` mode, which runs one model on several devices (understand "hardware part", not whole machine). One model on my CPU, iGPU and NPU *at the same time*, from one Docker command? That sounded perfect, too perfect...

So I started big, with Intel's brand new `OpenVINO/Qwen4-35B-A3B-int4-ov`, a [*Mixture of Experts*](https://en.wikipedia.org/wiki/Mixture_of_experts) (*MoE*, where a router only wakes up a few "expert" sub-networks per token):

```terminal
$ docker run --rm -p 127.0.0.1:8000:8000 \
  --device /dev/dri --device /dev/accel \
  --group-add=$(stat -c "%g" /dev/accel/accel0) \
  --group-add=$(stat -c "%g" /dev/dri/render* | head -n1) \
  -u $(id -u):$(id -g) -v ./models:/models \
  openvino/model_server:weekly \
  --rest_port 8000 --model_repository_path /models \
  --source_model OpenVINO/Qwen4-35B-A3B-int4-ov \
  --task text_generation \
  --target_device "HETERO:GPU,CPU,NPU"
```

The last line lists every chip I have, in priority order. It booted, saw all three devices, and answered at *3.4 tok/s*. Pure `GPU` gave 3.5 tok/s. And `HETERO:NPU` alone didn't even compile:

```log
[servable_initializer.cpp:725] Initializing Visual Language Model Continuous Batching servable
LLVM ERROR: Failed to infer result type(s): "IE.Interpolate"(...) {} : (tensor<?x?x?x?xf32>, ...)
```

From what I understood (later, after reading the documentation properly), `HETERO` is a priority list and nothing more. 

The first device takes every operation it supports and the next one only gets the leftovers. My iGPU supports the whole graph, so the CPU and NPU had nothing to do. With the NPU first, it hit the vision encoder (Qwen4 also reads images), whose shapes aren't fixed in advance, and the NPU compiler only accepts fixed shapes. All three chips also read the same RAM, so even a perfect split wouldn't give me more memory bandwidth, which is what decides decode speed on this kind of laptop.

> [!TIP]
> If you want two chips busy, run two models: one per device. That's where the rest of this post went.

About Qwen4 itself: whatever I tried, it stayed between 2 and 3.5 tok/s, was using more memory than I can spare, and crashed my laptop once. The model card labels it experimental, and it is. A dense `Qwen3-8B-int4-ov` ran at 9.7 tok/s on the same setup, so the server and GPU were fine. I may come back to Qwen4 once Intel drops the "experimental" tag.

## Try 2: focusing on the NPU alone

### Picking a model the NPU can compile

Browsing [OpenVINO's HuggingFace](https://huggingface.co/OpenVINO) page, I did find that they have a [*LLMs optimized for NPU* collection](https://huggingface.co/collections/OpenVINO/llms-optimized-for-npu) (ie. a collection of pre-compiled models tuned to run on NPU chips).

So I picked in the list one of the newest models to be my first NPU model: `OpenVINO/Qwen3.5-9B-nf4-ov`.

It died at compile time:

```log
[NPU_VCL] Compiler returned msg: Unsupported data type 'nf4'
```

My NPU is the old kind: Arrow Lake-H reuses Meteor Lake's NPU 3720 (at a respectable 13 TOPS), and the `nf4` format only works on Lunar Lake NPUs and newer. What the NPU 3720 wants is symmetric 4-bit weights, which on Hugging Face means the repos ending in `int4-cw-ov` or `int4-gq-ov`[^cwgq].

So, checking back at Intel's NPU collection, I went with my favourite family: [`LFM3-1.7B-int4-gq-ov`](https://huggingface.co/OpenVINO/LFM3-1.7B-int4-gq-ov) from Liquid AI, a small model post-trained for agents and tool calls, so exactly the job I had in mind.

```terminal
$ docker run --rm -p 127.0.0.1:8000:8000 \
  --device /dev/accel \
  --group-add=$(stat -c "%g" /dev/accel/accel0) \
  --group-add=$(stat -c "%g" /dev/dri/render* | head -n1) \
  -u $(id -u):$(id -g) -v ./models:/models \
  openvino/model_server:weekly \
  --rest_port 8000 --model_repository_path /models \
  --source_model OpenVINO/LFM3-1.7B-int4-gq-ov \
  --cache_dir /models/cache \
  --task text_generation \
  --max_prompt_len 7168 \
  --plugin_config '{"GENERATE_HINT": "BEST_PERF"}' \
  --target_device NPU
```

| Flag | What it does |
|---|---|
| `--device /dev/accel` + `--group-add` | Gives the container access to the NPU |
| `--cache_dir /models/cache` | Keeps the compiled model on disk, so restarts skip the long NPU compile |
| `--max_prompt_len 7168` | The biggest prompt the NPU compiles for (more on that number below) |
| `GENERATE_HINT: BEST_PERF` | Slower compile, faster decode |
| `--target_device NPU` | Uses OVMS's dedicated NPU pipeline |

The result was better than I hoped: *24 to 24.8 tok/s* of decode and about 2s to the first token. My CPU and GPU stayed free, and the laptop acted as if nothing ran.

<figure>
    <img src="/images/2026/12/openvino-model-server-npu-igpu-lfm3-banner.webp" alt="LFM3 banner" />
    <figcaption>LFM3 banner from Liquid AI</figcaption>
</figure>

### Nothing more than 7,168 tokens of context

The NPU compiles the model for a fixed prompt size, set as a parameter with `--max_prompt_len`. The default is 1,024 tokens, so my first chat with tools enabled failed straight away:

```log
INVALID_ARGUMENT: CalculatorGraph::Run() failed: Calculator::Process() for node "LLMExecutor"
failed: Input length exceeds the maximum allowed length
```

Fine, I'll raise it to 16k to begin with. My usual testing prompt is to ask the model to explain TCP in about 1,000 words, and here's what it thought about:

```txt
We need to understand the user's query. The user said: "What if we were really just
sitting here and not going anywhere?" This seems like a philosophical or contemplative
statement [...]
However, the instruction says "You are ChatGPT... Write responses." [...]
```

Then it wrote me two essays about stillness[^chatgpt]. Another try, with "What's this website? https://arthurbrugiere.fr/", and its reasoning saw an empty message:

```txt
We need to parse the user's message. [...] Let me re-read the user's input:
User:
User:

That looks empty. Maybe they forgot to paste their actual question. [...]
```

The model misreads the prompt before writing a single word, so a longer chat has nothing to do with it. I bisected `--max_prompt_len`, restarting the server each time and sending the same short prompt (and killing each answer as soon as I could see whether it understood the question):

| Model | `--max_prompt_len` | Response reserve | Result |
|---|---|---|---|
| LFM3-1.7B | 4,096 | default | OK |
| LFM3-1.7B | 4,608 | default | OK |
| LFM3-1.7B | 6,144 | default | OK |
| LFM3-1.7B | 7,168 | default | OK |
| LFM3-1.7B | 7,168 | 2,048 | OK |
| LFM3-1.7B | 7,680 | default | **Prompt misread** |
| LFM3-1.7B | 8,192 | default | **Prompt misread** |
| LFM2.5-1.2B | 8,192 | default | OK (38.2 tok/s) |
| LFM2.5-1.2B | 16,384 | default | **Empty answers** |

A few things to get from those tests:
- LFM3 breaks somewhere between a 7,168 and a 7,680 context, regardless of the prompt.
- The older LFM2.5 (no sliding-window layers, but a similar hybrid architecture) passes 8k, so 8k isn't a hard limit of the NPU. At 16k it only gave me empty answers.
- The 7,168 + 2,048 row matters: the total buffer then holds 9,216 tokens and still works, so the trigger is `--max_prompt_len` itself and not the memory the NPU reserves.

LFM3 already had a [sliding-window bug on the NPU](https://github.com/openvinotoolkit/openvino/issues/39370), fixed in OpenVINO 2026.5.1, and my 2027.0 image includes that fix. My guess is a second bug in the same LFM3-specific code. I opened [an issue](https://github.com/openvinotoolkit/openvino/issues/41292) with the table above.

> [!TIP]
> I also tried few extra NPU options from the model card and the docs (`NPUW_LLM_PREFILL_CHUNK_SIZE`, `NPU_TURBO`, the `HFA` attention hint, a bigger `MIN_RESPONSE_LEN`). None of them fixed the 8k case, and together they dropped decode from 24.0 to 20.8 tok/s. I kept only `GENERATE_HINT`.

### 7k is not enough

So the NPU works, as long as the whole conversation stays under 7,168 tokens. Even then, it fails: when Unsloth Studio (my GUI to talk to the LLM) fetched a web page for a search, the page pushed the prompt past the limit and LFM3 answered something unrelated, with no error anywhere. Any harness on top has to count tokens and trim before sending.

And a 7k agent that reads notes is useless to me: two fat notes and a few tool schemas, and the context is full. LFM2.5 at 8k isn't an option either, it's far behind LFM3 on everything agentic[^lfm25].

So the goal of using the NPU for a small laptop assistant is still dead for now... 😢

## Testing 2: the same server on the iGPU

Dropping the NPU is a thing, but I'm already running some tiny models on my iGPU with llama.cpp + SYCL ([explained here](/blog/2026/11/small-coding-model-arc-igpu/)). So, after some good performance results with the low-powered NPU, I got interested to see how it compared on iGPU.

Moving LFM3 to the iGPU is one flag. Or so I thought:
- Need to give the access to the iGPU device (`/dev/dri`);
- the GPU plugin refuses NPU options and stops with `Option not found: GENERATE_HINT`, so `--plugin_config` goes;
- `--max_prompt_len` is NPU-only too, because the GPU allocates its KV cache (the model's memory of the context) as the conversation grows.

```term
$ docker run --rm -p 127.0.0.1:8000:8000 \
  --device /dev/dri \
  --group-add=$(stat -c "%g" /dev/dri/render* | head -n1) \
  -u $(id -u):$(id -g) -v ./models:/models \
  openvino/model_server:weekly \
  --rest_port 8000 --model_repository_path /models --cache_dir /models/cache \
  --source_model OpenVINO/LFM3-1.7B-int4-gq-ov \
  --enable_prefix_caching true \
  --task text_generation \
  --target_device GPU
```

`--enable_prefix_caching` keeps the already-read start of a conversation, so each new turn only pays prefill for what's new. Same question, same chat client, LFM3 on both engines:

| LFM3-1.7B, one chat run | llama.cpp SYCL (Q6_K) | OVMS GPU (int4) |
|---|---|---|
| Prompt eval | 1.02 s | **0.65 s** |
| Decode | 24.2 t/s | **35.3 t/s** |

That's +46% decode. It's not an apples-to-apples comparison though: SYCL runs a 6-bit model and OVMS a 4-bit one, so SYCL reads roughly 1.5x more weights for each token. The quant alone could explain the whole gap, and I don't have a 6-bit version for OVMS to check.

### What context costs

To see how LFM3 holds up as the context grows, I used a small Python script talking to any OpenAI-compatible server. For each size, it sends a prompt of about that many tokens, streams the answer and measures Time to first token (TTFT), prefill and decode. Each prompt starts with a random tag so the prefix cache can't cheat, thinking is off, temperature is 0, every answer is forced to the same length, and each number is the median of two runs.

| LFM3-1.7B on OVMS GPU | 1k | 8k | 32k | 64k |
|---|---|---|---|---|
| Decode | 36.2 t/s | 36.4 t/s | 34.0 t/s | 27.4 t/s |
| Prefill | 3,344 t/s | 3,582 t/s | 2,115 t/s | 1,292 t/s |
| TTFT | 0.3 s | 2.3 s | 15.4 s | 50.3 s |

Decode (how fast the model talks) is flat up to 32k. As far as I understand, that's LFM3's architecture: only 6 of its 24 layers look at the whole context, 5 others only look at the last 256 tokens, and the rest are convolutions with a fixed-size state. So a new token costs almost the same at 32k as at 1k. Prefill (how fast the model reads your message/file/etc) is where long context hurts, with 15 s of waiting at 32k. In an agent session, prefix caching hides most of it, since each turn only reads the new tokens.

### A bigger brain: Qwen3.6-35B-A3B

LFM3 is fast, but it's a 1.7B model. For the questions that need more brains, I tried Intel's own `OpenVINO/Qwen3.6-35B-A3B-int4-ov`, the MoE Intel uses in its OVMS demos. It takes about 18 GB of RAM, and the same script gives:

| On OVMS GPU | LFM3-1.7B | Qwen3.6-35B-A3B |
|---|---|---|
| Decode, ~1k | **36.2 t/s** | 18.9 t/s |
| Decode, ~8k | **36.4 t/s** | 19.0 t/s |
| Decode, ~30k | **34.0 t/s** | 18.0 t/s |
| TTFT, ~1k | **0.3 s** | 4.2 s |
| TTFT, ~8k | **2.3 s** | 24.1 s |
| TTFT, ~30k | **15.4 s** | 109.5 s |

Decode is flat here too (as far as I understand, Qwen3.6 also mixes linear and full attention layers), and 19 tok/s is usable. Prefill runs at 260 to 310 tok/s, so a long document means almost two minutes before the first word. Qwen3.6 is clearly the smarter model, but only for short prompts.

### Why is the GPU only ~60% busy?

I kept an eye on the laptop's resource use during all of this, `gputop` showed the compute engine at 58% busy with Qwen3.6 and 63.5% with LFM3. Something was leaving a third of my GPU idle, so I went hunting:

- **RAM**: two sticks on two controllers, so dual channel, and `vmstat` showed zero swap. The 16 + 32 GiB mix leaves the last 16 GiB of the big stick in single channel, but the 1 GB LFM3 sits at the same ~60% as the 18 GB Qwen3.6, so RAM isn't the problem here.
- **Slow cores**: the busiest OVMS thread seemed to land on E-cores while the P-cores slept. Pinning the container to the P-cores (`--cpuset-cpus=0-5`) and the performance power profile: less than 1 tok/s difference, so noise.
- **Sampling**: greedy decoding (temperature 0) changed nothing.

<figure>
    <img src="/images/2026/12/openvino-model-server-npu-igpu-gputop.webp" alt="gputop showing ovms at about 60% busy" />
    <figcaption>gputop screenshot during a generation</figcaption>
</figure>

I don't understand this part well enough, so credit where it's due: the explanation below comes from [Claude Opus 5.5](https://claude.ai):

> With the pinned thread at about 64% CPU and the GPU at about 65%, neither side is saturated, so they're taking turns. Each token, the GPU runs its many small kernels, then waits while the host synchronises and schedules the next step. On a 1.7B model, kernels finish so fast that this fixed overhead becomes a big share of every token. NVIDIA solves it with CUDA graphs, which record a token's kernel sequence once and replay it. There's no setting for that on my side, so the 60% stays until Intel's stack improves.

## What to use when and for what task

| | Model | Context | Speed | For |
|---|---|---|---|---|
| NPU (OVMS) | LFM3-1.7B | ≤ 7,168 tokens | ~24 t/s | Short background jobs, at almost no cost |
| iGPU (OVMS) | LFM3-1.7B | 32k and more | ~35 t/s | Agents, long notes, daily small-model work |
| iGPU (OVMS) | Qwen3.6-35B-A3B | Short prompts | <20 t/s | Questions that need more reasoning |
| iGPU (OVMS) | Qwen4-35B-A3B | | 2 to 3.5 t/s | Nothing yet, too experimental |

Against my five initial goals: the NPU works, but 7k tokens is too short for the agent I wanted, and the bug is now in Intel's hands. The impossible trio exists on the iGPU instead, with LFM3 at 16k and beyond. Deployment is the best part, one `docker run` per model, no build, no requantization. The laptop stays usable, and the NPU stays a nice bonus for small jobs.

*Bref*, I came to use the NPU and I'm leaving with a reason to use OpenVINO on the GPU. Nothing is deployed yet (it's the holidays), but when I set up that vault agent, it'll most likely be on OVMS, which is not where I expected to land after last month. 🙃

<!-- --- -->

[^1]: Hi there, I know: Ollama bad. Just naming as it's the better known llama.cpp wrapper :)

[^cwgq]: Both are symmetric INT4. `cw` (channel-wise) shares one scale per output channel: faster, a bit less accurate, recommended for bigger models. `gq` (group quantization) shares one scale per 128 weights: more accurate, recommended for models up to about 4 to 5B. That's why the small LFM models ship as `gq`.

[^chatgpt]: Yes, my local LFM3 thinks it's ChatGPT. It's not the first small model to do that.

[^lfm25]: Liquid's own numbers put LFM3-1.7B at 38.42 on WebArena-Verified against 3.02 for the bigger LFM2.5-2.6B. Vendor numbers, so salt to taste, but a gap that size doesn't come from benchmark tuning alone.
