let localStream;

async function startCamera(){

try{

localStream = await navigator.mediaDevices.getUserMedia({
video:true,
audio:true
});

document.getElementById("localVideo").srcObject = localStream;

}catch(e){

alert("Camera access denied");

}

}

startCamera();

function toggleMic(){

const audioTrack = localStream.getAudioTracks()[0];

audioTrack.enabled = !audioTrack.enabled;

}

function toggleCamera(){

const videoTrack = localStream.getVideoTracks()[0];

videoTrack.enabled = !videoTrack.enabled;

}

function endCall(){

localStream.getTracks().forEach(track=>track.stop());

window.location.href="chat.html";

}