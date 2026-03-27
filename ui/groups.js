// MOCK GROUP DATA

const groups=[

{
id:1,
name:"Developers",
members:["Alice","Bob","Charlie"],
messages:[
{type:"received",text:"Welcome to the group"},
{type:"sent",text:"Hello team"}
]
},

{
id:2,
name:"Designers",
members:["Emma","Frank"],
messages:[
{type:"received",text:"New design update"}
]
}

];

let currentGroup=groups[0];


// RENDER GROUP LIST

function renderGroups(){

const list=document.getElementById("groupList");

list.innerHTML="";

groups.forEach(g=>{

const div=document.createElement("div");

div.className="group-item";

div.innerText=g.name;

div.onclick=()=>selectGroup(g);

list.appendChild(div);

});

}

renderGroups();


// SELECT GROUP

function selectGroup(group){

currentGroup=group;

document.getElementById("groupName").innerText=group.name;

renderMembers();

renderGroupMessages();

}


// RENDER MEMBERS

function renderMembers(){

const list=document.getElementById("memberList");

list.innerHTML="";

currentGroup.members.forEach(member=>{

const div=document.createElement("div");

div.className="member";

div.innerHTML=`

<span class="member-name">${member}</span>
<button onclick="removeMember('${member}')">x</button>

`;

list.appendChild(div);

});

}


// REMOVE MEMBER

function removeMember(name){

currentGroup.members=currentGroup.members.filter(m=>m!==name);

renderMembers();

}


// RENDER GROUP MESSAGES

function renderGroupMessages(){

const body=document.getElementById("groupChatBody");

body.innerHTML="";

currentGroup.messages.forEach(msg=>{

const div=document.createElement("div");

div.className=`message ${msg.type}`;

if(msg.image){

div.innerHTML=`<img src="${msg.image}" class="image-message" onclick="openImage('${msg.image}')">`;

}
else if(msg.audio){

div.innerHTML=`<audio controls src="${msg.audio}"></audio>`;

}else{

div.innerHTML=msg.text;

}

body.appendChild(div);

});

}


// SEND MESSAGE

function sendGroupMessage(){

const input=document.getElementById("groupMessageInput");

const text=input.value;

if(!text) return;

currentGroup.messages.push({

type:"sent",
text

});

input.value="";

renderGroupMessages();

}


// CREATE GROUP MODAL

function openCreateGroup(){

document.getElementById("createGroupModal").style.display="flex";

}

function closeCreateGroup(){

document.getElementById("createGroupModal").style.display="none";

}


// CREATE GROUP

function createGroup(){

const name=document.getElementById("groupNameInput").value;

if(!name) return;

groups.push({

id:Date.now(),
name,
members:["You"],
messages:[]

});

closeCreateGroup();

renderGroups();

}

let groupPreviewImage=null;

function openGroupFilePicker(){

document.getElementById("groupFileInput").click();

}

function previewGroupFile(event){

const file=event.target.files[0];

if(!file) return;

const reader=new FileReader();

reader.onload=function(e){

groupPreviewImage=e.target.result;

document.getElementById("groupPreviewImage").src=groupPreviewImage;

document.getElementById("groupPreviewPanel").style.display="flex";

};

reader.readAsDataURL(file);

}

function sendGroupImage(){

if(!groupPreviewImage) return;

currentGroup.messages.push({

type:"sent",
image:groupPreviewImage

});

cancelGroupPreview();

renderGroupMessages();

}

function cancelGroupPreview(){

groupPreviewImage=null;

document.getElementById("groupPreviewPanel").style.display="none";

}

let groupRecorder;
let groupAudioChunks=[];

async function startVoiceRecord(){

const stream = await navigator.mediaDevices.getUserMedia({audio:true});

groupRecorder = new MediaRecorder(stream);

groupRecorder.start();

groupAudioChunks=[];

groupRecorder.ondataavailable=e=>{

groupAudioChunks.push(e.data);

};

groupRecorder.onstop=()=>{

const blob=new Blob(groupAudioChunks,{type:'audio/webm'});

const url=URL.createObjectURL(blob);

currentGroup.messages.push({

type:"sent",
audio:url

});

renderGroupMessages();

};

setTimeout(()=>{

groupRecorder.stop();

},3000);

}