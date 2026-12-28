
showSetupWarning();
async function setNewPassword(){
 if(!sb){setStatus("Supabase ist noch nicht verbunden.");return}
 const p1=document.getElementById("p1").value,p2=document.getElementById("p2").value;
 if(p1.length<8){setStatus("Bitte mindestens 8 Zeichen verwenden.");return}
 if(p1!==p2){setStatus("Die Passwörter stimmen nicht überein.");return}
 const {error}=await sb.auth.updateUser({password:p1});
 if(error){setStatus(error.message);return}
 setStatus("Passwort gespeichert. Du kannst jetzt dein Profil öffnen.","ok");
}
function setStatus(msg,type="error"){const e=document.getElementById("status");e.textContent=msg;e.className=`status show ${type}`}
