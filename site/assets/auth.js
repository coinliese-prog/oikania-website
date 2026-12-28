
showSetupWarning();
let mode="login";
function setMode(m){
 mode=m;
 document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.mode===m));
 document.getElementById("nameRow").style.display=m==="signup"?"block":"none";
 document.getElementById("submitBtn").textContent=m==="signup"?"Konto erstellen":"Einloggen";
 document.getElementById("modeHelp").innerHTML=m==="signup"?"Du erhältst je nach Supabase-Einstellung eine Bestätigungs-E-Mail.":"Noch kein Zugang? Wechsle oben auf „Registrieren“.";
}
function status(msg,type="error"){const el=document.getElementById("status");el.textContent=msg;el.className=`status show ${type}`}
async function submitAuth(){
 if(!sb){status("Supabase ist noch nicht verbunden. Bitte zuerst assets/config.js einrichten.");return}
 const email=document.getElementById("email").value.trim(), password=document.getElementById("password").value;
 if(!email||password.length<6){status("Bitte gültige E-Mail und mindestens 6 Zeichen Passwort eingeben.");return}
 if(mode==="signup"){
   const fullName=document.getElementById("fullName").value.trim();
   if(!fullName){status("Bitte deinen Namen eingeben.");return}
   const {data,error}=await sb.auth.signUp({email,password,options:{data:{full_name:fullName},emailRedirectTo:(OIKANIA_CONFIG.SITE_URL||location.origin)+"/mein-profil.html"}});
   if(error){status(error.message);return}
   status("Konto angelegt. Prüfe ggf. deine E-Mail zur Bestätigung.","ok");
 }else{
   const {error}=await sb.auth.signInWithPassword({email,password});
   if(error){status("Login nicht möglich: "+error.message);return}
   location.href="mein-profil.html";
 }
}
async function forgotPassword(){
 if(!sb){status("Supabase ist noch nicht verbunden.");return}
 const email=document.getElementById("email").value.trim();if(!email){status("Bitte zuerst deine E-Mail eingeben.");return}
 const redirect=(OIKANIA_CONFIG.SITE_URL||location.origin)+"/reset-password.html";
 const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:redirect});
 if(error){status(error.message);return}
 status("E-Mail zum Zurücksetzen des Passworts wurde versendet.","ok");
}
document.querySelectorAll(".tab").forEach(x=>x.onclick=()=>setMode(x.dataset.mode));
setMode("login");
