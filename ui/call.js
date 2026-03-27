let localStream;

async function startMic(){

try{

localStream = await navigator.mediaDevices.getUserMedia({
audio:true
});

}catch(e){

alert("Microphone access denied");

}

}

startMic();

function toggleMic(){

const audioTrack = localStream.getAudioTracks()[0];

audioTrack.enabled = !audioTrack.enabled;

}

function endCall(){

if(localStream){

localStream.getTracks().forEach(track=>track.stop());

}

window.location.href="chat.html";

}