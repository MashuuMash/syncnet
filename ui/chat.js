const chatBody=document.getElementById("chatBody");

const messages=[];

function renderMessages(){

if(!chatBody) return;

chatBody.innerHTML="";

messages.forEach(msg=>{

const div=document.createElement("div");

div.className=`message ${msg.type}`;

if(msg.image){

div.innerHTML=`<img src="${msg.image}" class="image-message" onclick="openImage('${msg.image}')">`;

}
else if(msg.audio){

div.innerHTML=`<audio controls src="${msg.audio}"></audio>`;

}else{

div.innerHTML=`
${msg.text}
<div class="meta">${msg.type==="sent"?"Seen":""}</div>
`;

}

chatBody.appendChild(div);

});

chatBody.scrollTop=chatBody.scrollHeight;

}


function sendMessage(){

const input=document.getElementById("messageInput");

if(!input) return;

const text=input.value;

if(!text) return;

messages.push({type:"sent",text});

input.value="";

renderMessages();

simulateReply();

}


function simulateReply(){

const indicator=document.getElementById("typingIndicator");

if(indicator) indicator.style.display="block";

setTimeout(()=>{

messages.push({
type:"received",
text:"Auto reply from Alice"
});

if(indicator) indicator.style.display="none";

renderMessages();

},1500);

}

let mediaRecorder;
let audioChunks=[];

async function startVoiceRecord(){

const button = event.target;

button.classList.add("voice-recording");

const stream = await navigator.mediaDevices.getUserMedia({audio:true});

mediaRecorder = new MediaRecorder(stream);

mediaRecorder.start();

audioChunks=[];

mediaRecorder.ondataavailable=e=>{

audioChunks.push(e.data);

};

mediaRecorder.onstop=()=>{

const blob=new Blob(audioChunks,{type:'audio/webm'});

const url=URL.createObjectURL(blob);

messages.push({

type:"sent",
audio:url

});

button.classList.remove("voice-recording");

renderMessages();

};

setTimeout(()=>{

mediaRecorder.stop();

},3000);

}