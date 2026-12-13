// Optional stereo WAV export for listening and spectrum checks.
function audioPreview(mix, seconds = 10) {
    const left=mix.getChannelData(0), right=mix.getChannelData(1);
    const frames=Math.min(seconds*12000,Math.floor(mix.length/4));
    const wav=new Uint8Array(44+frames*4), view=new DataView(wav.buffer);
    const tag=(i,s)=>wav.set(new TextEncoder().encode(s),i);
    tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data');
    for(const [i,n] of [[4,wav.length-8],[16,16],[24,12000],[28,48000],[40,wav.length-44]])view.setUint32(i,n,true);
    for(const [i,n] of [[20,1],[22,2],[32,4],[34,16]])view.setUint16(i,n,true);
    for(let i=0;i<frames;i++){
        view.setInt16(44+4*i,32767*left[4*i],true);
        view.setInt16(46+4*i,32767*right[4*i],true);
    }
    let raw='';
    for(let i=0;i<wav.length;i+=8192)raw+=String.fromCharCode(...wav.subarray(i,i+8192));
    document.querySelector('pre').textContent='WAV'+btoa(raw);
}
