let selectedImage=null;

function openFilePicker(){

document.getElementById("fileInput").click();

}


// PREVIEW IMAGE

function previewFile(event){

const file=event.target.files[0];

if(!file) return;

const reader=new FileReader();

reader.onload=function(e){

selectedImage=e.target.result;

document.getElementById("previewImage").src=selectedImage;

document.getElementById("previewPanel").style.display="flex";

};

reader.readAsDataURL(file);

}


// CANCEL PREVIEW

function cancelPreview(){

selectedImage=null;

document.getElementById("previewPanel").style.display="none";

}


// SEND IMAGE

function sendImage(){

messages.push({

type:"sent",
image:selectedImage

});

cancelPreview();

renderMessages();

}


// UPDATE MESSAGE RENDER

function renderMessages(){

chatBody.innerHTML="";

messages.forEach(msg=>{

const div=document.createElement("div");

div.className=`message ${msg.type}`;

if(msg.image){

div.innerHTML=`
<img src="${msg.image}" class="image-message" onclick="openImage('${msg.image}')">
`;

}else{

div.innerHTML=msg.text;

}

chatBody.appendChild(div);

});

chatBody.scrollTop=chatBody.scrollHeight;

}


// IMAGE VIEWER

function openImage(src){

document.getElementById("viewerImage").src=src;

document.getElementById("imageViewer").style.display="flex";

}

document.getElementById("imageViewer").onclick=function(){

this.style.display="none";

};