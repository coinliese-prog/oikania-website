
(function(){
  window.escapeHtml = (s="") => String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
  window.initials = (name="") => name.split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0].toUpperCase()).join("") || "OI";
  window.toast = (msg) => {
    let t=document.getElementById("toast");
    if(!t){t=document.createElement("div");t.id="toast";t.className="toast";document.body.appendChild(t)}
    t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200);
  };
  window.configured = () => {
    const c=window.OIKANIA_CONFIG||{};
    return c.SUPABASE_URL && !c.SUPABASE_URL.includes("DEIN-PROJEKT") && c.SUPABASE_ANON_KEY && !c.SUPABASE_ANON_KEY.includes("DEIN-");
  };
  window.sb = null;
  if(window.configured() && window.supabase){
    window.sb = window.supabase.createClient(
      window.OIKANIA_CONFIG.SUPABASE_URL,
      window.OIKANIA_CONFIG.SUPABASE_ANON_KEY,
      {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}}
    );
  }
  window.showSetupWarning = () => {
    const el=document.querySelector(".setup-warning");
    if(el && !window.configured()) el.classList.add("show");
  };
  window.requireSession = async () => {
    if(!window.sb){ location.href="login.html"; return null; }
    const {data:{session}}=await window.sb.auth.getSession();
    if(!session){location.href="login.html";return null}
    return session;
  };
  window.signOut = async () => {
    if(window.sb) await window.sb.auth.signOut();
    location.href="index.html";
  };
})();
