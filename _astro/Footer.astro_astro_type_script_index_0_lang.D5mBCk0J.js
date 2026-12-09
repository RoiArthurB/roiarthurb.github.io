var e=[{bg:`#DCEBFF`,fg:`#1D4ED8`},{bg:`#DFF7E2`,fg:`#166534`},{bg:`#FDE7D8`,fg:`#C2410C`},{bg:`#F5E3FF`,fg:`#7E22CE`},{bg:`#FFE3E3`,fg:`#BE123C`},{bg:`#E3F7F5`,fg:`#0F766E`}];function t(e){let t=e.split(/\s+/).map(e=>e.replace(/[^A-Za-z]/g,``)).filter(Boolean);return t.length===0?`NA`:t.length===1?t[0].slice(0,2).toUpperCase():`${t[0][0]}${t[t.length-1][0]}`.toUpperCase()}function n(t){return e[Array.from(t).reduce((e,t)=>e+t.charCodeAt(0),0)%e.length]}function r(e){let r=e||`Unknown`,i=t(r),a=n(r),o=`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" role="img" aria-label="${r}">
      <rect width="200" height="200" rx="100" fill="${a.bg}" />
      <text
        x="50%"
        y="50%"
        dominant-baseline="central"
        text-anchor="middle"
        font-family="Atkinson, Arial, sans-serif"
        font-size="76"
        font-weight="700"
        letter-spacing="2"
        fill="${a.fg}"
      >${i}</text>
    </svg>
  `.trim();return`data:image/svg+xml;charset=UTF-8,${encodeURIComponent(o)}`}var i=document.getElementById(`author-modal`),a=document.getElementById(`close-modal`),o=document.getElementById(`modal-avatar`),s=document.getElementById(`modal-name`),c=document.getElementById(`modal-title`),l=document.getElementById(`modal-role`);document.getElementById(`modal-bio`);var u=document.getElementById(`modal-socials`),d=null;i&&(document.querySelectorAll(`.author-modal-trigger`).forEach(e=>{e.hasAttribute(`data-modal-initialized`)||(e.setAttribute(`data-modal-initialized`,`true`),e.tagName!==`BUTTON`&&e.addEventListener(`keydown`,t=>{(t.key===`Enter`||t.key===` `)&&(t.preventDefault(),e.click())}),e.addEventListener(`click`,t=>{t.preventDefault(),t.stopPropagation(),d=e;let n=e.getAttribute(`data-member`);if(!n)return;let a=JSON.parse(n);if(s&&(s.textContent=a.name),c&&(c.textContent=a.title||``),l&&(l.textContent=a.role||``),o){let e=r(a.name);o.onerror=()=>{o.onerror=null,o.src=e},o.src=a.id?`/avatars/${a.id}.webp`:a.avatar||e,o.style.display=`block`}let f=``;a.website&&(f+=`
                    <a href="${a.website}" target="_blank" rel="noopener noreferrer" aria-label="Website" class="social-icon-btn">
                        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>
                    </a>`),a.github&&(f+=`
                    <a href="${a.github}" target="_blank" rel="noopener noreferrer" aria-label="GitHub" class="social-icon-btn">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true" focusable="false"><path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"></path></svg>
                    </a>`),a.linkedin&&(f+=`
                    <a href="${a.linkedin}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" class="social-icon-btn">
                        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>
                    </a>`),a.google_scholar&&(f+=`
                    <a href="${a.google_scholar}" target="_blank" rel="noopener noreferrer" aria-label="Google Scholar" class="social-icon-btn">
                        <svg fill="currentColor" viewBox="0 0 32 32" width="20" height="20" xmlns="http://www.w3.org/2000/svg"><path d="M14.573 2.729c-0.729 0.484-4.292 2.849-7.917 5.255s-6.589 4.396-6.589 4.422c0 0.026 0.182 0.146 0.406 0.266 0.224 0.13 3.797 2.109 7.953 4.411l7.542 4.193 0.193-0.099c0.109-0.052 2.891-1.641 6.188-3.521l5.99-3.427 0.036 10.599h3.557v-12.401l-4.615-3.094c-6.219-4.167-11.188-7.448-11.307-7.474-0.063-0.010-0.703 0.38-1.438 0.87zM7.141 22.177l0.016 2.672 8.828 5.292 8.891-5.339v-2.641c0-1.458-0.016-2.646-0.031-2.646-0.021 0-1.76 1.042-3.87 2.323l-4.406 2.661-0.578 0.339-1.755-1.052c-1.464-0.875-2.927-1.755-4.385-2.641l-2.672-1.615c-0.031-0.010-0.042 1.177-0.036 2.646z"></path></svg>
                    </a>`),a.orcid&&(f+=`
                    <a href="${a.orcid}" target="_blank" rel="noopener noreferrer" aria-label="ORCID" class="social-icon-btn">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zM7.369 4.378c.525 0 .947.431.947.947s-.422.947-.947.947a.95.95 0 0 1-.947-.947c0-.525.422-.947.947-.947zm-.722 3.038h1.444v10.041H6.647V7.416zm3.562 0h3.9c3.712 0 5.344 2.653 5.344 5.025 0 2.578-2.016 5.025-5.325 5.025h-3.919V7.416zm1.444 1.303v7.444h2.297c3.272 0 4.022-2.484 4.022-3.722 0-2.016-1.284-3.722-4.097-3.722h-2.222z"/></svg>
                    </a>`),a.email&&(f+=`
                    <a href="mailto:${a.email}" aria-label="Email" class="social-icon-btn">
                        <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                    </a>`),u&&(u.innerHTML=f),document.body.style.overflow=`hidden`,i&&i.showModal()}))}),i.addEventListener(`close`,()=>{document.body.style.overflow=``,d?.focus(),d=null}),a&&a.addEventListener(`click`,()=>{i.close()}),i.addEventListener(`click`,e=>{let t=i.getBoundingClientRect();(e.clientX<t.left||e.clientX>t.right||e.clientY<t.top||e.clientY>t.bottom)&&i.close()}));