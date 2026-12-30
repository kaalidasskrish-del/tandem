import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);
const app = document.querySelector('#app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let user=null, pw=sessionStorage.getItem('tandem:pw')||'', forms=[], view='forms', lang=localStorage.getItem('tandem:lang')||'en', saved={}, nudgeState=null;
const T={en:{forms:'Forms',add:'+ Add',details:'My details',account:'Account',paper:'Your paperwork',create:'Create paperwork'},ta:{forms:'படிவங்கள்',add:'+ சேர்',details:'என் விவரம்',account:'கணக்கு',paper:'உங்கள் ஆவணங்கள்',create:'ஆவணம் உருவாக்கு'},tanglish:{forms:'Forms',add:'+ Add pannu',details:'En details',account:'Account',paper:'Un paperwork',create:'Paperwork create pannu'},hi:{forms:'फॉर्म',add:'+ जोड़ें',details:'मेरी जानकारी',account:'खाता',paper:'आपके दस्तावेज़',create:'दस्तावेज़ बनाएं'},ml:{forms:'ഫോമുകൾ',add:'+ ചേർക്കുക',details:'എന്റെ വിവരങ്ങൾ',account:'അക്കൗണ്ട്',paper:'നിങ്ങളുടെ രേഖകൾ',create:'രേഖ ഉണ്ടാക്കുക'},te:{forms:'ఫారమ్‌లు',add:'+ చేర్చు',details:'నా వివరాలు',account:'ఖాతా',paper:'మీ పత్రాలు',create:'పత్రం సృష్టించు'}};
const t=k=>(T[lang]||T.en)[k]||k;
const TEMPLATES={
 'Complaint':{icon:'🛡️',check:['ID proof copy','Bill / receipt','Photos or screenshots','Previous complaint number, if any'],body:'I wish to bring the following issue to your attention: [describe the issue, date, place and impact]. I request you to look into this matter and take the necessary action at the earliest.'},
 'Leave application':{icon:'📄',check:['Leave dates','Reason proof, if required','Handover note'],body:'I request leave from [start date] to [end date] due to [reason]. I will complete my pending work before the leave and remain reachable for urgent matters.'},
 'Refund request':{icon:'💸',check:['Payment receipt','Order / transaction ID','Bank details for refund'],body:'I request a refund of [amount] for [product/service] paid on [date] vide transaction [transaction ID]. The refund is requested because [reason]. Please process the refund to my original payment method.'},
 'RTI application':{icon:'🏛️',check:['RTI fee payment proof','ID proof copy','Specific questions list'],body:'Under the Right to Information Act, 2005, I request the following information: [list each question clearly]. Please provide the information within the time limit prescribed under the Act.'},
 'Bank request':{icon:'🏦',check:['Passbook / account proof','ID proof copy','Supporting documents'],body:'With reference to my account [account number — CHECK], I request you to [state the request clearly]. Please confirm once the request is processed.'},
 'Landlord letter':{icon:'🏠',check:['Rental agreement copy','Rent receipts','Photos, if repair related'],body:'With reference to the property at [property address], I wish to inform you about [issue/request]. I request you to kindly [expected action] by [date].'},
 'Police complaint draft':{icon:'🚨',check:['ID proof copy','Photos / screenshots','Witness details, if any','Supporting documents'],body:'I wish to report the following incident: [what happened, date, time, place, persons involved]. I request you to register my complaint and take necessary action.'},
 'Mail':{icon:'✉️',check:['Receiver email','Attachments, if any'],body:'[Write the main points of your mail here.]'},
 'Bill':{icon:'🧾',check:['Bill copy','Payment proof'],body:'Regarding the bill dated [date] for [amount], I wish to state: [details].'},
 'Application':{icon:'🗂️',check:['ID proof copy','Supporting documents'],body:'I respectfully submit this application regarding [subject]. [Details.] I request you to kindly consider and approve the same.'},
 'Draft letter':{icon:'✍️',check:['Supporting documents'],body:'[Write the main points of your letter here.]'},
 'Form':{icon:'📋',check:['ID proof copy','Photo','Supporting documents'],body:'[Form details.]'}
};
const TONES={formal:{open:'Respected Sir/Madam,',close:'Thanking you.\nYours faithfully,'},firm:{open:'Sir/Madam,',close:'I expect a prompt response and resolution.\nYours faithfully,'},friendly:{open:'Hello,',close:'Thanks a lot for your help.\nWarm regards,'}};
const metaKey=()=> 'tandem:meta:'+(user?.id||'guest');
const getMeta=()=>{try{return JSON.parse(localStorage.getItem(metaKey())||'{}')}catch{return{}}};
const setMeta=m=>localStorage.setItem(metaKey(),JSON.stringify(m));
const formMeta=id=>getMeta()[id]||{};
function patchMeta(id,patch){const m=getMeta();m[id]={...(m[id]||{}),...patch};setMeta(m);return m[id]}
async function key(p){const m=await crypto.subtle.importKey('raw',new TextEncoder().encode(p),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:new TextEncoder().encode('tandem-v1'),iterations:120000,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function enc(o,p){const iv=crypto.getRandomValues(new Uint8Array(12));const c=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(p),new TextEncoder().encode(JSON.stringify(o)));return{iv:[...iv],c:[...new Uint8Array(c)]}}
async function dec(e,p){if(!e||!p)return{};const b=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(e.iv)},await key(p),new Uint8Array(e.c));return JSON.parse(new TextDecoder().decode(b))}
async function loadSaved(){try{const{data}=await sb.from('profiles').select('encrypted_details').eq('id',user.id).maybeSingle();saved=await dec(data?.encrypted_details,pw)}catch{saved={}}return saved}
function toast(msg){let el=document.querySelector('#toast');if(!el){el=document.createElement('div');el.id='toast';document.body.appendChild(el)}el.textContent=msg;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),2800)}
function buildDraft({type,title,details,tone='formal',due='',receiver=''}){
 const d=saved,tn=TONES[tone]||TONES.formal;
 const field=(v,ph)=>v?esc(v):`[${ph} — CHECK]`;
 return `FORM: ${type}\nName: ${field(d.name,'your name')}\nAddress: ${field(d.address,'your address')}\nPhone: ${field(d.phone,'phone')}\nEmail: ${field(user?.email,'email')}\nDate: ${new Date().toLocaleDateString('en-IN')}${receiver?`\nTo: ${receiver}`:''}${due?`\nDue date: ${due}`:''}\n\nSubject: ${title}\n\n${tn.open}\n\n${details||'[details — CHECK]'}\n\n${tn.close}\n${d.name||'[your name — CHECK]'}\n\nDrafted by Tandem. Please review every line before approving.`;
}
function shell(title,body){
 const waiting=forms.filter(f=>f.status.startsWith('Waiting')).length, approved=forms.filter(f=>f.status.startsWith('Approved')).length;
 app.innerHTML=`<div class="scene" aria-hidden="true"><span class="paper p1">🧾<small>Bill</small></span><span class="paper p2">✉️<small>Letter</small></span><span class="paper p3">📄<small>Complaint</small></span><span class="paper p4">🛡️<small>Approved</small></span><span class="paper p5">📝<small>Draft</small></span><span class="paper p6">💸<small>Receipt</small></span></div><header class="top"><div class="brand"><span class="logo">T</span><div><b>Tandem</b><small>Paperwork, one tap</small></div></div><button class="searchBtn" onclick="openSearch()" title="Search Tandem">🔍</button><div id="searchBox"></div><select class="lang" onchange="setLang(this.value)">${[['en','English'],['ta','தமிழ்'],['tanglish','Tanglish'],['hi','हिन्दी'],['ml','മലയാളം'],['te','తెలుగు']].map(([v,n])=>`<option value="${v}" ${lang===v?'selected':''}>${n}</option>`).join('')}</select></header>
 <section class="hero"><div class="tag">TANDEM ✦ ONE TAP, YOUR APPROVAL</div><h1>${title}</h1><p>Applications, complaints, mails, bills and letters — drafted for you, approved by you. Tandem never submits anything on its own.</p>
 <div class="stats"><div><b>${forms.length}</b><span>Total drafts</span></div><div><b>${waiting}</b><span>Waiting</span></div><div><b>${approved}</b><span>Approved</span></div></div></section>
 <section class="quick">${Object.entries(TEMPLATES).slice(0,6).map(([x,v])=>`<button class="quick-card" onclick="quickAdd('${x}')"><span>${v.icon}</span>${x}</button>`).join('')}</section>
 <main class="page">${body}</main>
 <nav>${[['forms',t('forms')],['add',t('add')],['saved',t('details')],['account',t('account')]].map(([v,n])=>`<button class="${view===v?'active':''}" onclick="go('${v}')">${n}</button>`).join('')}</nav>
 <button id="nudgeFab" onclick="toggleNudge()">💬 Nudge</button>
 <aside id="nudgePanel"><div class="nudge-head"><b>Nudge</b><span class="small">drafts only · you approve</span><button class="ghost" onclick="toggleNudge()">×</button></div><div id="chat"><p>👋 Hi, I'm Nudge. Tell me what to draft — type or tap 🎤 and speak. I will ask only for missing details, one at a time, and never submit anything.</p></div><div class="nudge-row"><button class="ghost" onclick="voiceTo('msg')" title="Voice input">🎤</button><input id="msg" placeholder="Draft a leave application..." onkeydown="if(event.key==='Enter')nudge()"><button onclick="nudge()">Send</button></div></aside>`;
}
window.setLang=v=>{lang=v;localStorage.setItem('tandem:lang',v);go(view);translatePage(v)};
function translatePage(v){const map={en:'en',ta:'ta',tanglish:'en',hi:'hi',ml:'ml',te:'te'};const target=map[v]||'en';document.cookie=`googtrans=/en/${target};path=/`;if(!document.querySelector('#google_translate_element')){const d=document.createElement('div');d.id='google_translate_element';d.style.display='none';document.body.appendChild(d);window.googleTranslateElementInit=()=>new google.translate.TranslateElement({pageLanguage:'en',includedLanguages:'en,ta,hi,ml,te',autoDisplay:false},'google_translate_element');const sc=document.createElement('script');sc.src='https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';document.body.appendChild(sc)}setTimeout(()=>{const sel=document.querySelector('.goog-te-combo');if(sel){sel.value=target;sel.dispatchEvent(new Event('change'))}},900)}
window.toggleNudge=()=>document.querySelector('#nudgePanel')?.classList.toggle('open');
window.voiceTo=async id=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Voice works in Chrome or Edge only');return}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});stream.getTracks().forEach(t=>t.stop())}catch{toast('Microphone blocked. Allow mic in browser settings');return}const r=new SR();r.lang={en:'en-IN',ta:'ta-IN',tanglish:'en-IN',hi:'hi-IN',ml:'ml-IN',te:'te-IN'}[lang]||'en-IN';r.interimResults=true;r.continuous=false;r.onresult=e=>{const txt=[...e.results].map(x=>x[0].transcript).join(' ');const el=document.querySelector('#'+id);if(el){el.value=txt;el.dispatchEvent(new Event('input',{bubbles:true}))}};r.onerror=e=>toast(e.error==='not-allowed'?'Microphone blocked. Allow mic in browser settings':e.error==='no-speech'?'No voice heard. Tap mic and speak again':'Voice error: '+e.error);try{r.start();toast('Listening… speak now')}catch{toast('Voice already listening')}};
async function loadForms(){const{data,error}=await sb.from('forms').select('*').order('created_at',{ascending:false});if(error)throw error;forms=data||[]}
window.go=async v=>{if(!user)return auth();view=v;try{await loadSaved();
 if(v==='forms'){await loadForms();shell(t('paper'),deadlineBoard()+`<div class="card"><input id="search" placeholder="Search drafts..." oninput="filterForms()"><select id="filter" onchange="filterForms()"><option value="">All status</option><option>Waiting</option><option>Approved</option><option>Submitted</option><option>Replied</option></select><div id="formList">${formList(forms)}</div></div>`)}
 if(v==='add')shell(t('create'),addHtml());
 if(v==='saved')shell(t('details'),`<div class="card"><h2>My details vault</h2><p class="small">Encrypted in your browser before saving. Auto-filled into drafts; missing fields show [CHECK].</p>${['name','address','phone','idNumber'].map(k=>`<label>${k}${saved[k]?'':' — missing [CHECK]'}</label><input id="d-${k}" placeholder="${k}" value="${esc(saved[k]||'')}">`).join('')}<button onclick="saveDetails()">Save encrypted</button><p id="note" class="small"></p></div>`);
 if(v==='account')shell(t('account'),accountHtml());
}catch(e){shell('Something went wrong',`<div class="card">${esc(e.message)}</div>`)}}
function deadlineBoard(){const m=getMeta();const items=forms.map((f,i)=>({f,i,due:m[f.id]?.due})).filter(x=>x.due).sort((a,b)=>a.due.localeCompare(b.due));if(!items.length)return'';return`<div class="card"><h2>⏰ Deadlines & reminders</h2>${items.map(({f,i,due})=>{const days=Math.ceil((new Date(due)-new Date(new Date().toDateString()))/864e5);return`<article class="form-row"><div><b>${esc(f.title)}</b><small>Due ${esc(due)} · ${days<0?Math.abs(days)+' days overdue':days===0?'due today':days+' days left'}</small></div><button onclick="review(${i})">Open</button></article>`}).join('')}</div><section class="stack"><h2>Powered by</h2><div><span>Gemini AI</span><span>Supabase Auth</span><span>PostgreSQL</span><span>Row Level Security</span><span>AES-GCM Encryption</span><span>PBKDF2</span><span>Vercel Serverless</span><span>Google Translate</span><span>Web Speech API</span><span>GitHub CI Deploy</span></div></section><footer class="legal"><span>© 2026 Tandem by Krish. All rights reserved.</span><button class="ghost" onclick="legal(\'terms\')">Terms and Conditions</button><button class="ghost" onclick="legal(\'privacy\')">Privacy Statement</button><button class="ghost" onclick="legal(\'copyright\')">Copyright</button></footer><div id="legalBox"></div>`}
function formList(list){return list.length?list.map(f=>{const i=forms.indexOf(f);return`<article class="form-row"><div><b>${esc(f.title)}</b><small>${esc(f.type)} · ${new Date(f.created_at).toLocaleDateString()}</small><span class="status">${esc(f.status)}</span></div><button onclick="review(${i})">Review</button></article>`}).join(''):'<p>No drafts yet. Tap + Add.</p>'}
window.filterForms=()=>{const q=document.querySelector('#search').value.toLowerCase(),s=document.querySelector('#filter').value;document.querySelector('#formList').innerHTML=formList(forms.filter(f=>(f.title+f.type+f.draft).toLowerCase().includes(q)&&(!s||f.status.startsWith(s))))};
function addHtml(type='Application'){
 const tpl=TEMPLATES[type]||TEMPLATES.Application;
 return`<div class="card"><h2>Template library</h2><div class="templates">${Object.entries(TEMPLATES).map(([x,v])=>`<button class="ghost ${x===type?'tpl-active':''}" onclick="quickAdd('${x}')">${v.icon} ${x}</button>`).join('')}</div>
 <label>Type</label><select id="type" onchange="quickAdd(this.value)">${Object.keys(TEMPLATES).map(x=>`<option ${x===type?'selected':''}>${x}</option>`).join('')}</select>
 <label>To / receiver (optional)</label><input id="receiver" placeholder="e.g. The Manager, ABC Bank" oninput="livePreview()">
 <label>Title</label><input id="title" placeholder="e.g. ${esc(type)}" value="${esc(type)}" oninput="livePreview()">
 <label>Tone</label><select id="tone" onchange="livePreview()"><option value="formal">Formal</option><option value="firm">Firm</option><option value="friendly">Friendly</option></select>
 <label>Details</label><textarea id="details" rows="6" oninput="livePreview()">${esc(tpl.body)}</textarea>
 <button class="ghost" onclick="voiceTo('details')">🎤 Speak details</button>
 <label>Due date / reminder</label><input id="due" type="date" oninput="livePreview()">
 <h3>Attachment checklist</h3>${tpl.check.map((c,j)=>`<label class="check"><input type="checkbox" class="att" value="${esc(c)}"> ${esc(c)}</label>`).join('')}
 <button onclick="addForm()">Draft it for me</button><p id="note" class="small"></p></div>
 <div class="card"><h2>Live preview</h2><pre id="preview"></pre></div>
 <div class="card"><h2>📎 Upload a letter / notice</h2><p class="small">Preview it here and paste its text — Tandem does not read the file automatically (no OCR yet), so paste or type the key lines and Nudge drafts your reply.</p><input type="file" accept="image/*,.pdf,.txt" onchange="previewUpload(this)"><div id="uploadPreview"></div><textarea id="uploadText" rows="4" placeholder="Paste the letter/notice text or its key lines here..."></textarea><button class="ghost" onclick="replyDraft()">Draft a reply to this</button></div>`;
}
window.livePreview=()=>{const el=document.querySelector('#preview');if(!el)return;el.textContent=buildDraft({type:document.querySelector('#type').value,title:document.querySelector('#title').value||document.querySelector('#type').value,details:document.querySelector('#details').value,tone:document.querySelector('#tone').value,due:document.querySelector('#due').value,receiver:document.querySelector('#receiver').value})};
window.quickAdd=async type=>{view='add';await loadSaved();shell(t('create'),addHtml(type));livePreview()};
window.previewUpload=input=>{const file=input.files?.[0];const box=document.querySelector('#uploadPreview');if(!file||!box)return;const url=URL.createObjectURL(file);box.innerHTML=file.type.startsWith('image/')?`<img class="upload-img" src="${url}" alt="Uploaded document preview"><p class="small">${esc(file.name)}</p>`:file.type==='application/pdf'?`<iframe class="upload-pdf" src="${url}" title="Uploaded PDF preview"></iframe><p class="small">${esc(file.name)}</p>`:`<p class="small">${esc(file.name)} selected. Paste its text below.</p>`;if(file.type.startsWith('text/'))file.text().then(txt=>{document.querySelector('#uploadText').value=txt})};
window.replyDraft=()=>{const txt=document.querySelector('#uploadText').value.trim();if(!txt){toast('Paste the letter text first');return}document.querySelector('#type').value='Draft letter';document.querySelector('#title').value='Reply to received letter/notice';document.querySelector('#details').value=`With reference to the letter/notice received, the key contents are:\n"${txt.slice(0,1200)}"\n\nIn response, I wish to state: [your reply points — CHECK]. I request you to kindly consider the above.`;livePreview();toast('Reply draft ready in preview — review, then Draft it')};
async function saveDraft({type,title,draft,due='',tone='formal',checklist=[]}){
 const{data,error}=await sb.from('forms').insert({type,title,draft}).select().single();if(error)throw error;
 patchMeta(data.id,{due,tone,checklist,timeline:[{s:'Drafted',at:new Date().toISOString()}],versions:[{draft,at:new Date().toISOString()}]});
 await loadForms();return forms.findIndex(f=>f.id===data.id);
}
window.addForm=async()=>{const note=document.querySelector('#note');try{await loadSaved();const type=document.querySelector('#type').value,title=document.querySelector('#title').value||type;
 const draft=buildDraft({type,title,details:document.querySelector('#details').value,tone:document.querySelector('#tone').value,due:document.querySelector('#due').value,receiver:document.querySelector('#receiver').value});
 const checklist=[...document.querySelectorAll('.att')].map(c=>({label:c.value,done:c.checked}));
 const i=await saveDraft({type,title,draft,due:document.querySelector('#due').value,tone:document.querySelector('#tone').value,checklist});
 toast('Draft ready for your review');review(i)}catch(e){note.textContent=e.message}};
function timelineHtml(f){const m=formMeta(f.id);const steps=['Drafted','Approved','Submitted','Replied'];const done=new Set((m.timeline||[{s:'Drafted'}]).map(x=>x.s));if(f.status.startsWith('Approved'))done.add('Approved');if(f.status.startsWith('Submitted')){done.add('Approved');done.add('Submitted')}if(f.status.startsWith('Replied')){done.add('Approved');done.add('Submitted');done.add('Replied')}
 return`<div class="timeline">${steps.map(s=>`<div class="tl-step ${done.has(s)?'done':''}"><span></span>${s}</div>`).join('')}</div>${(m.timeline||[]).map(x=>`<p class="small">${esc(x.s)} · ${new Date(x.at).toLocaleString()}</p>`).join('')}`}
window.review=i=>{const f=forms[i];if(!f)return go('forms');view='forms';const m=formMeta(f.id);
 shell('Review draft',`<div class="card print-area"><h2>${esc(f.title)}</h2><span class="status">${esc(f.status)}</span>${timelineHtml(f)}<pre id="draftText">${esc(f.draft)}</pre>
 ${m.due?`<p class="small">⏰ Due ${esc(m.due)}</p>`:''}
 ${(m.checklist||[]).length?`<h3>Attachment checklist</h3>${m.checklist.map((c,j)=>`<label class="check"><input type="checkbox" ${c.done?'checked':''} onchange="toggleCheck(${i},${j},this.checked)"> ${esc(c.label)}</label>`).join('')}`:''}
 ${m.sign?`<p class="small">✍️ E-sign record: ${esc(m.sign.name)} · ${esc(m.sign.date)} (recorded on this device)</p>`:''}
 <div class="actions">${f.status.startsWith('Waiting')?`<button onclick="approve(${i})">✓ Approve — one tap</button>`:''}
 ${f.status.startsWith('Approved')?`<button onclick="markStatus(${i},'Submitted')">I submitted it</button>`:''}
 ${f.status.startsWith('Submitted')?`<button onclick="markStatus(${i},'Replied')">Reply received</button>`:''}
 <button class="ghost" onclick="editDraft(${i})">Edit</button><button class="ghost" onclick="undoDraft(${i})">Undo</button>
 <button class="ghost" onclick="copyDraft(${i})">Copy</button><button class="ghost" onclick="copyEnglish(${i})">English copy</button>
 <button class="ghost" onclick="window.print()">Print / PDF</button><button class="ghost" onclick="proofPack(${i})">Proof pack</button>
 <button class="ghost" onclick="shareDraft(${i})">Share</button><button class="ghost" onclick="whatsappDraft(${i})">WhatsApp</button>
 <button class="ghost danger" onclick="deleteDraft(${i})">Delete</button></div>
 <h3>E-sign approval</h3><input id="signName" placeholder="Type your full name to sign" value="${esc(saved.name||'')}"><button class="ghost" onclick="esign(${i})">Sign & record date</button>
 <h3>Version history</h3>${(m.versions||[]).map((v,j)=>`<p class="small">v${j+1} · ${new Date(v.at).toLocaleString()} <button class="ghost mini" onclick="restoreVersion(${i},${j})">Restore</button></p>`).join('')||'<p class="small">No versions yet.</p>'}
 </div>`)};
window.toggleCheck=(i,j,done)=>{const f=forms[i],m=formMeta(f.id);const checklist=[...(m.checklist||[])];if(checklist[j])checklist[j]={...checklist[j],done};patchMeta(f.id,{checklist})};
window.approve=async i=>{const f=forms[i];const status='Approved by you ✓ (ready to submit/print)';const{error}=await sb.from('forms').update({status}).eq('id',f.id);if(error){toast(error.message);return}f.status=status;const m=formMeta(f.id);patchMeta(f.id,{timeline:[...(m.timeline||[{s:'Drafted',at:f.created_at}]),{s:'Approved',at:new Date().toISOString()}]});toast('Approved. Next: print, PDF, share, or mark submitted after you send it.');review(i)};
window.markStatus=async(i,s)=>{const f=forms[i];const{error}=await sb.from('forms').update({status:s+' by you ✓'}).eq('id',f.id);if(error){toast(error.message);return}f.status=s+' by you ✓';const m=formMeta(f.id);patchMeta(f.id,{timeline:[...(m.timeline||[]),{s,at:new Date().toISOString()}]});review(i)};
window.editDraft=i=>{const f=forms[i];shell('Edit draft',`<div class="card"><input id="editTitle" value="${esc(f.title)}"><textarea id="editText" rows="16" oninput="document.querySelector('#preview').textContent=this.value">${esc(f.draft)}</textarea><button onclick="saveEdit(${i})">Save changes</button><button class="ghost" onclick="review(${i})">Cancel</button></div><div class="card"><h2>Live preview</h2><pre id="preview">${esc(f.draft)}</pre></div>`)};
window.saveEdit=async i=>{const f=forms[i],title=document.querySelector('#editTitle').value,draft=document.querySelector('#editText').value;const{error}=await sb.from('forms').update({title,draft,status:'Waiting for your approval'}).eq('id',f.id);if(error){toast(error.message);return}const m=formMeta(f.id);patchMeta(f.id,{versions:[...(m.versions||[]),{draft,at:new Date().toISOString()}]});Object.assign(f,{title,draft,status:'Waiting for your approval'});toast('Saved. Review and approve again.');review(i)};
window.undoDraft=async i=>{const f=forms[i],m=formMeta(f.id),vs=m.versions||[];if(vs.length<2){toast('Nothing to undo');return}const prev=vs[vs.length-2].draft;const{error}=await sb.from('forms').update({draft:prev,status:'Waiting for your approval'}).eq('id',f.id);if(error){toast(error.message);return}patchMeta(f.id,{versions:vs.slice(0,-1)});Object.assign(f,{draft:prev,status:'Waiting for your approval'});toast('Undone');review(i)};
window.restoreVersion=async(i,j)=>{const f=forms[i],m=formMeta(f.id),v=(m.versions||[])[j];if(!v)return;const{error}=await sb.from('forms').update({draft:v.draft,status:'Waiting for your approval'}).eq('id',f.id);if(error){toast(error.message);return}patchMeta(f.id,{versions:[...(m.versions||[]),{draft:v.draft,at:new Date().toISOString()}]});Object.assign(f,{draft:v.draft,status:'Waiting for your approval'});toast('Version restored');review(i)};
window.copyDraft=async i=>{await navigator.clipboard.writeText(forms[i].draft);toast('Copied')};
window.copyEnglish=async i=>{await navigator.clipboard.writeText(forms[i].draft);toast(lang==='en'?'English copy copied':'Copied as-is — full translation needs an AI service, not connected yet')};
window.shareDraft=async i=>{const f=forms[i];if(navigator.share){try{await navigator.share({title:f.title,text:f.draft})}catch{}}else{await navigator.clipboard.writeText(f.draft);toast('Share not supported here — copied instead')}};
window.whatsappDraft=i=>window.open('https://wa.me/?text='+encodeURIComponent(forms[i].draft),'_blank');
window.proofPack=i=>{const f=forms[i],m=formMeta(f.id);const w=window.open('','_blank');if(!w){toast('Allow pop-ups for proof pack');return}w.document.write(`<title>Tandem proof pack</title><style>body{font-family:system-ui;margin:40px;line-height:1.6}pre{white-space:pre-wrap;border:1px solid #ccc;padding:16px}</style><h1>Tandem proof pack</h1><p><b>${esc(f.title)}</b> · ${esc(f.type)}<br>Status: ${esc(f.status)}<br>Created: ${new Date(f.created_at).toLocaleString()}<br>Printed: ${new Date().toLocaleString()}${m.due?`<br>Due: ${esc(m.due)}`:''}${m.sign?`<br>E-sign: ${esc(m.sign.name)} · ${esc(m.sign.date)}`:''}</p><h2>Timeline</h2>${(m.timeline||[]).map(x=>`<p>${esc(x.s)} — ${new Date(x.at).toLocaleString()}</p>`).join('')}<h2>Draft</h2><pre>${esc(f.draft)}</pre><script>window.print()<\/script>`);w.document.close()};
window.esign=i=>{const name=document.querySelector('#signName').value.trim();if(!name){toast('Type your full name first');return}patchMeta(forms[i].id,{sign:{name,date:new Date().toLocaleString()}});toast('E-sign recorded on this device');review(i)};
window.deleteDraft=async i=>{if(!confirm('Delete this draft?'))return;await sb.from('forms').delete().eq('id',forms[i].id);toast('Deleted');go('forms')};
window.saveDetails=async()=>{const note=document.querySelector('#note');if(!pw){note.textContent='Sign out and sign in again first.';return}const d={};['name','address','phone','idNumber'].forEach(k=>d[k]=document.querySelector('#d-'+k).value);const{error}=await sb.from('profiles').upsert({id:user.id,email:user.email,encrypted_details:await enc(d,pw)});note.textContent=error?error.message:'Saved encrypted ✓';if(!error){saved=d;toast('Details saved')}};
function accountHtml(){return`<div class="card"><h2>${esc(user.email)}</h2><p>Tandem drafts only. Nothing is sent or submitted until you review and tap Approve.</p><button class="ghost" onclick="logout()">Sign out</button><button class="danger" onclick="del()">Delete my data</button></div>
<div class="card"><h2>FAQs</h2>${[['Does Tandem submit automatically?','No. Every draft waits for your review and one-tap approval. You submit it yourself, then mark it submitted.'],['Who can see my details?','Only your account. Saved details are encrypted in your browser before saving.'],['Can Nudge read my uploaded letter?','Not yet — preview it, paste its text, and Tandem drafts the reply. OCR/AI reading needs a connected AI service.'],['How do I get a PDF?','Open the draft and tap Print / PDF or Proof pack, then save as PDF.']].map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>
<div class="card"><h2>Feedback</h2><textarea id="feedback" rows="4" placeholder="What should Tandem improve?"></textarea><button onclick="sendFeedback()">Save feedback</button><p id="fbNote" class="small"></p></div>
<div class="card"><h2>Privacy</h2><p>Your forms and saved details belong to you. Tandem does not sell your data. Delete your data anytime from this page.</p></div>`}
window.sendFeedback=()=>{const v=document.querySelector('#feedback').value.trim();if(!v)return;const all=JSON.parse(localStorage.getItem('tandem:feedback')||'[]');all.push({v,at:new Date().toISOString()});localStorage.setItem('tandem:feedback',JSON.stringify(all));document.querySelector('#fbNote').textContent='Thanks. Feedback saved on this device.';toast('Feedback saved')};
function chatAdd(who,html){const c=document.querySelector('#chat');if(!c)return;c.innerHTML+=`<p><b>${who}:</b> ${html}</p>`;c.scrollTop=99999}
function detectType(low){if(low.includes('police')||low.includes('theft')||low.includes('stolen'))return'Police complaint draft';if(low.includes('leave'))return'Leave application';if(low.includes('refund'))return'Refund request';if(low.includes('rti'))return'RTI application';if(low.includes('bank'))return'Bank request';if(low.includes('landlord')||low.includes('rent'))return'Landlord letter';if(low.includes('complaint'))return'Complaint';if(low.includes('mail')||low.includes('email'))return'Mail';if(low.includes('bill'))return'Bill';if(low.includes('letter'))return'Draft letter';return'Application'}
async function ruleNudge(m){await loadSaved();
 if(nudgeState?.step==='receiver'){nudgeState.receiver=m;nudgeState.step='details';chatAdd('Nudge','Got it. Now tell me the details — what happened / what you need, with dates if any.');return}
 if(nudgeState?.step==='details'){const s=nudgeState;nudgeState=null;const draft=buildDraft({type:s.type,title:s.title,details:m,receiver:s.receiver});
  try{const i=await saveDraft({type:s.type,title:s.title,draft,checklist:(TEMPLATES[s.type]?.check||[]).map(label=>({label,done:false}))});
  chatAdd('Nudge',`Draft ready — nothing submitted. Review every line, then tap Approve.<pre>${esc(draft)}</pre><button onclick="toggleNudge();review(${i})">Review draft</button>`)}catch(e){chatAdd('Nudge',esc(e.message))}return}
 const low=m.toLowerCase();
 if(/^(hi|hello|hey)\b/.test(low)){chatAdd('Nudge','Hi! Tell me what to draft — a leave application, complaint, refund, RTI, bank or landlord letter, mail or bill.');return}
 if(!/(draft|write|application|complaint|leave|refund|rti|bank|landlord|mail|email|bill|letter|form|police)/.test(low)){chatAdd('Nudge','I help with paperwork and the Tandem app. Tell me what to draft, e.g. "draft a leave application".');return}
 const type=detectType(low);nudgeState={type,title:type,step:'receiver'};
 chatAdd('Nudge',`Okay, a ${esc(type)}. Who is it addressed to? (name / office — or type "skip")`)};

// Real AI: Nudge tries Vercel /api/nudge first, then Netlify function.
// Key stays server-side. Only placeholders sent — never passwords/real values.
async function aiNudge(m){
 const context=nudgeState?`User is mid-draft: type=${nudgeState.type||''}, receiver=${nudgeState.receiver||'not given yet'}, waiting for=${nudgeState.step||''}. Their latest message answers that.`:'';
 const body=JSON.stringify({
  message:m,language:lang,context,
  savedDetails:{name:!!saved.name,address:!!saved.address,phone:!!saved.phone,email:!!user?.email}
 });
 let data=null;
 for(const url of ['/api/nudge','/.netlify/functions/nudge']){
  try{
   const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body});
   if(!res.ok)continue;
   data=await res.json();
   if(data&&(data.reply||data.draft))break;
   data=null;
  }catch{/* try next endpoint, then rule fallback */}
 }
 if(!data)throw new Error('AI unavailable');
 if(!data||(!data.reply&&!data.draft))throw new Error('AI unavailable');
 nudgeState=null;
 if(data.reply)chatAdd('Nudge',esc(data.reply));
 if(data.draft){
  // Fill placeholders locally — real details never left this browser.
  const fill=(v,ph)=>v||`[${ph} — CHECK]`;
  const draft=data.draft
   .replaceAll('[saved name]',fill(saved.name,'your name'))
   .replaceAll('[saved address]',fill(saved.address,'your address'))
   .replaceAll('[saved phone]',fill(saved.phone,'phone'))
   .replaceAll('[saved email]',fill(user?.email,'email'));
  const type=data.type||detectType(m.toLowerCase()),title=data.title||type;
  const i=await saveDraft({type,title,draft,checklist:(TEMPLATES[type]?.check||[]).map(label=>({label,done:false}))});
  chatAdd('Nudge',`Draft ready — nothing submitted. Review every line, then tap Approve.<pre>${esc(draft)}</pre><button onclick="toggleNudge();review(${i})">Review draft</button>`);
 }
}
window.nudge=async()=>{const input=document.querySelector('#msg'),m=input.value.trim();if(!m)return;input.value='';chatAdd('You',esc(m));await loadSaved();
 try{await aiNudge(m)}catch{await ruleNudge(m)}};
window.logout=async()=>{sessionStorage.clear();pw='';user=null;await sb.auth.signOut();auth()};
window.del=async()=>{if(!confirm('Delete all your Tandem forms and saved details?'))return;await sb.from('forms').delete().eq('user_id',user.id);await sb.from('profiles').delete().eq('id',user.id);localStorage.removeItem(metaKey());logout()};
function auth(){app.innerHTML=`<div class="scene" aria-hidden="true"><span class="paper p1">🧾<small>Bill</small></span><span class="paper p2">✉️<small>Letter</small></span><span class="paper p3">📄<small>Complaint</small></span><span class="paper p4">🛡️<small>Approved</small></span><span class="paper p5">📝<small>Draft</small></span><span class="paper p6">💸<small>Receipt</small></span></div><section class="hero auth-hero"><button class="searchBtn" onclick="openSearch()" title="Search Tandem">🔍</button><div id="searchBox"></div><div class="brand auth-brand"><span class="logo">T</span><div><b>Tandem</b><small>Paperwork, one tap</small></div></div><h1>Paperwork,<br>one tap.</h1><p>Forms, bills, applications, complaints, mails and drafts — done for you, approved by you.</p><div class="stats"><div><b>1 tap</b><span>Approval</span></div><div><b>Private</b><span>Your data</span></div><div><b>Nudge</b><span>Draft help</span></div></div></section><div class="card"><input id="email" type="email" placeholder="Email"><input id="pass" type="password" placeholder="Password"><button onclick="signin()">Sign in</button><button class="ghost" onclick="signup()">Create account</button><button class="ghost" onclick="reset()">Forgot password</button><p id="note" class="small"></p></div><section class="stack"><h2>Powered by</h2><div><span>Gemini AI</span><span>Supabase Auth</span><span>PostgreSQL</span><span>Row Level Security</span><span>AES-GCM Encryption</span><span>Vercel Serverless</span><span>Google Translate</span><span>Web Speech API</span></div></section><footer class="legal"><span>© 2026 Tandem by Krish. All rights reserved.</span><button class="ghost" onclick="legal(\'terms\')">Terms and Conditions</button><button class="ghost" onclick="legal(\'privacy\')">Privacy Statement</button><button class="ghost" onclick="legal(\'copyright\')">Copyright</button></footer><div id="legalBox"></div>`}
window.signup=async()=>{const{error}=await sb.auth.signUp({email:document.querySelector('#email').value,password:document.querySelector('#pass').value});document.querySelector('#note').textContent=error?error.message:'Account created. Check your email, click the verify link, then sign in.'};
window.signin=async()=>{const email=document.querySelector('#email').value,password=document.querySelector('#pass').value;const{data,error}=await sb.auth.signInWithPassword({email,password});if(error){document.querySelector('#note').textContent=error.message;return}user=data.user;pw=password;sessionStorage.setItem('tandem:pw',pw);await sb.from('profiles').upsert({id:user.id,email:user.email});go('forms')};
window.reset=async()=>{const{error}=await sb.auth.resetPasswordForEmail(document.querySelector('#email').value);document.querySelector('#note').textContent=error?error.message:'Password reset email sent.'};
const{data:{session}}=await sb.auth.getSession();user=session?.user||null;user?go('forms'):auth();

window.legal=t=>{const box=document.querySelector('#legalBox');const txt={terms:['Terms and Conditions','Tandem drafts paperwork only. Nothing is sent, filed or submitted without your review and one-tap approval. You are responsible for checking every line before approving or submitting. Do not use Tandem for illegal, harmful or false documents.'],privacy:['Privacy Statement','Your account, forms and saved details belong to you. Saved details are encrypted in your browser before saving. Tandem does not sell your data. You can delete your data anytime from Account.'],copyright:['Copyright','© 2026 Tandem by Krish. All rights reserved. Tandem name, logo, design and content belong to Krish unless stated otherwise.']}[t];box.innerHTML=`<div class="card legal-card"><h2>${txt[0]}</h2><p>${txt[1]}</p><button class="ghost" onclick="document.querySelector('#legalBox').innerHTML=''">Close</button></div>`;box.scrollIntoView({behavior:'smooth'})};

window.openSearch=()=>{const items=[['Forms','forms'],['Add draft','add'],['My details','details'],['Account','account'],['Complaint','add'],['Leave application','add'],['Refund request','add'],['RTI application','add'],['Bank request','add'],['Landlord letter','add'],['Police complaint','add'],['Terms and Conditions','legal:terms'],['Privacy Statement','legal:privacy'],['Copyright','legal:copyright'],['Tech stack','stack'],['Nudge AI','nudge']];document.querySelector('#searchBox').innerHTML=`<div class="searchOverlay"><div class="searchCard"><input id="globalSearch" placeholder="Search Tandem..." oninput="filterSearch(this.value)"><div id="searchResults">${items.map(i=>`<button class="ghost" data-name="${i[0].toLowerCase()}" onclick="searchGo('${i[1]}')">${i[0]}</button>`).join('')}</div><button onclick="document.querySelector('#searchBox').innerHTML=''">Close</button></div></div>`;document.querySelector('#globalSearch').focus()};
window.filterSearch=q=>{document.querySelectorAll('#searchResults button').forEach(b=>b.style.display=b.dataset.name.includes(q.toLowerCase())?'block':'none')};
window.searchGo=t=>{document.querySelector('#searchBox').innerHTML='';if(t.startsWith('legal:')){legal(t.split(':')[1]);return}if(t==='stack'){document.querySelector('.stack')?.scrollIntoView({behavior:'smooth'});return}if(t==='nudge'){toggleNudge();return}if(user)go(t)};
