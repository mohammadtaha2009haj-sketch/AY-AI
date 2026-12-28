from pathlib import Path

ROOT = Path.cwd()

dashboard_path = ROOT / "public/assets/DashboardPage-29YIm_Oz.js"
adapter_path = ROOT / "public/ay-adapter.js"

if not dashboard_path.exists() or not adapter_path.exists():
    raise SystemExit(
        "Run this script from the AY-AI repository root. "
        "Expected public/assets/DashboardPage-29YIm_Oz.js and public/ay-adapter.js."
    )

dashboard = dashboard_path.read_text(encoding="utf-8")
adapter = adapter_path.read_text(encoding="utf-8")

def replace_once(text: str, old: str, new: str, label: str) -> str:
    count = text.count(old)
    if count != 1:
        raise SystemExit(f"Patch stopped safely: expected one {label} anchor, found {count}. No files were written.")
    return text.replace(old, new, 1)

# Home: keep the current dashboard bundle (the one index-BAypUKfo.js actually imports)
# and read per-user Knowledge Storage from the authenticated D1 endpoint.
dashboard = replace_once(
    dashboard,
    '[t,A]=l.useState(null),[c,N]=l.useState(!0),[R,y]=l.useState(!1),q=l.useMemo',
    '[t,A]=l.useState(null),[ks,ksSet]=l.useState(null),[c,N]=l.useState(!0),[R,y]=l.useState(!1),q=l.useMemo',
    "dashboard storage state",
)
dashboard = replace_once(
    dashboard,
    'l.useEffect(()=>{k()},[]),l.useEffect(()=>{u.state?.denied',
    'l.useEffect(()=>{k(),fetch("/api/knowledge/storage",{credentials:"same-origin"}).then(e=>{if(!e.ok)throw Error("storage unavailable");return e.json()}).then(ksSet).catch(()=>ksSet(null))},[]),l.useEffect(()=>{u.state?.denied',
    "dashboard storage request",
)
old_card = 's.jsxs("div",{className:"dash-storage",children:[s.jsx(cs,{value:P,size:64,stroke:5}),s.jsxs("div",{className:"dash-storage-copy",children:[s.jsxs("span",{className:"dash-storage-label",children:[s.jsx(us,{size:13,"aria-hidden":"true"}),a("dashboard.storage")]}),s.jsx("strong",{className:"num",children:t?a("dashboard.storageUsed",{used:C(t.storageUsed,d),total:C(t.storageLimit,d)}):"—"})]})]})'
new_card = 's.jsxs("div",{className:"dash-storage",children:[s.jsxs("div",{className:"dash-storage-copy",children:[s.jsxs("span",{className:"dash-storage-label",children:[s.jsx(us,{size:13,"aria-hidden":"true"}),d==="fa"?"فضای ذخیره‌سازی دانش":"Knowledge storage"]}),s.jsx("strong",{className:"num",children:ks?ks.usedBytes<1024?`${ks.usedBytes} B`:ks.usedBytes<1048576?`${(ks.usedBytes/1024).toFixed(1)} KB`:ks.usedBytes<1073741824?`${(ks.usedBytes/1048576).toFixed(2)} MB`:`${(ks.usedBytes/1073741824).toFixed(2)} GB`:"—"}),s.jsx("span",{style:{display:"block",fontSize:11,color:"var(--text-muted)",marginTop:4},children:ks?(d==="fa"?`${ks.documentCount} سند · ${ks.chunkCount} بخش`:`${ks.documentCount} documents · ${ks.chunkCount} chunks`):(d==="fa"?"اطلاعات ذخیره‌سازی در دسترس نیست":"Storage data unavailable")})]})]})'
dashboard = replace_once(dashboard, old_card, new_card, "dashboard storage card")

# Credits: move the control into the actual topbar flex row, after theme/language
# controls and before the divider. This prevents fixed-position overlap.
adapter = replace_once(
    adapter,
    'box.style.cssText="position:fixed;top:12px;inset-inline-end:76px;z-index:60;font-size:11px;display:flex;flex-direction:column;align-items:flex-end;gap:6px";',
    'box.id="ay-credit-control";box.style.cssText="position:relative;inset:auto;z-index:70;flex:none;font-size:11px;display:flex;flex-direction:column;align-items:flex-end;gap:6px";',
    "credit control positioning",
)
adapter = replace_once(
    adapter,
    'panel.id="ay-quota";panel.hidden=true;panel.style.cssText=skin+"border-radius:14px;padding:10px 12px;width:min(260px,calc(100vw - 20px))";',
    'panel.id="ay-quota";panel.hidden=true;panel.style.cssText=skin+"position:absolute;top:calc(100% + 8px);inset-inline-end:0;z-index:80;border-radius:14px;padding:10px 12px;width:min(260px,calc(100vw - 24px))";',
    "credit panel anchoring",
)
adapter = replace_once(
    adapter,
    'if(!box.isConnected)document.body.append(box)',
    'if(!box.isConnected){const host=document.querySelector(".app-topbar-right");const divider=host?.querySelector(".topbar-divider");if(host)host.insertBefore(box,divider||null)}',
    "credit control mount",
)

# The app header is rendered by React after the adapter script. Observe until it exists,
# then mount exactly once. If it already exists, mount immediately.
mount_code = 'const mountCreditControl=()=>{const host=document.querySelector(".app-topbar-right");if(!host)return false;const divider=host.querySelector(".topbar-divider");if(!box.isConnected)host.insertBefore(box,divider||null);return true};const creditObserver=new MutationObserver(()=>{if(mountCreditControl())creditObserver.disconnect()});creditObserver.observe(document.documentElement,{childList:true,subtree:true});mountCreditControl();'
anchor = 'box.append(panel,pill);'
adapter = replace_once(adapter, anchor, anchor + mount_code, "credit control observer")

# Write only after every anchor has been validated.
dashboard_path.write_text(dashboard, encoding="utf-8")
adapter_path.write_text(adapter, encoding="utf-8")
print("AY-AI patch applied.")
print("Changed only:")
print("- public/assets/DashboardPage-29YIm_Oz.js")
print("- public/ay-adapter.js")
print("Next: run npm run build, then deploy the AY-AI Worker.")
