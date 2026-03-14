
// MOCK FRIEND DATA

const friends = [

{
id:1,
name:"Alice",
online:true
},

{
id:2,
name:"Bob",
online:false
},

{
id:3,
name:"Charlie",
online:true
}

];

// RENDER FRIEND LIST

function renderFriends(){

const list=document.getElementById("friendList");

list.innerHTML="";

friends.forEach(friend=>{

const item=document.createElement("div");

item.className="sidebar-item friend-card";

item.innerHTML=`

<div class="friend-info">

<div class="avatar"></div>

<div>

<div class="friend-name">${friend.name}</div>

<div class="presence ${friend.online?"online":"offline"}">
${friend.online?"Online":"Offline"}
</div>

</div>

</div>

`;

item.addEventListener("click",()=>{

window.location.href="chat.html";

});

list.appendChild(item);

});

}

renderFriends();


// SEARCH MODAL

function openSearch(){

document.getElementById("searchModal").style.display="flex";

}

function closeSearch(){

document.getElementById("searchModal").style.display="none";

}

function openChat(name){
window.location.href="chat.html";
}
// SEARCH MOCK USERS

const users=[

"Daniel",
"Emma",
"Frank",
"Grace"

];

function searchUser(){

const keyword=document.getElementById("searchInput").value;

const results=document.getElementById("searchResults");

results.innerHTML="";

users
.filter(u=>u.toLowerCase().includes(keyword.toLowerCase()))
.forEach(user=>{

const div=document.createElement("div");

div.className="sidebar-item search-item";

div.innerHTML=`

<span>${user}</span>

<button class="btn-small">Add</button>

`;

div.querySelector("button").onclick=(e)=>{

e.stopPropagation();

sendRequest(user);

};

results.appendChild(div);

});

}


// SEND FRIEND REQUEST

function sendRequest(name){

alert("Friend request sent to "+name);

}