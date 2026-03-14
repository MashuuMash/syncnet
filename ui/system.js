function random(min,max){
return Math.floor(Math.random()*(max-min)+min);
}

setInterval(()=>{

document.getElementById("onlineUsers").innerText=random(5,50);
document.getElementById("socketCount").innerText=random(10,80);
document.getElementById("msgRate").innerText=random(1,20);

},2000);


/* UPDATE PROFILE */

function updateProfile(){

const name=document.getElementById("profileName").value;
const password=document.getElementById("newPassword").value;

alert("Profile updated");

console.log({
name,
password
});

}