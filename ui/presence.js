function showToast(message){

const container=document.getElementById("toastContainer");

if(!container) return;

const toast=document.createElement("div");

toast.className="toast";

toast.innerText=message;

container.appendChild(toast);

setTimeout(()=>{

toast.remove();

},3000);

}


function showTyping(){

const indicator=document.getElementById("typingIndicator");

if(!indicator) return;

indicator.style.display="block";

setTimeout(()=>{

indicator.style.display="none";

},2000);

}