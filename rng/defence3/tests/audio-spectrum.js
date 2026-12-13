// Offline comparison only. Hann-windowed stereo FFT with 50% overlap.
// The reference clip does not need to be deployed with the game.
function audioSpectrum(left, right, rate, seconds = 10) {
    const n = 8192, re = new Float64Array(n), im = new Float64Array(n);
    const edges = [80,160,320,640,1280,2560,5120,Infinity], power = edges.map(()=>0);
    const cos = new Float64Array(n), sin = new Float64Array(n);
    for(let i=0;i<n;i++){
        cos[i]=Math.cos(2*Math.PI*i/n);
        sin[i]=Math.sin(2*Math.PI*i/n);
    }
    for(let p=0;p+n<=Math.min(left.length,rate*seconds);p+=n/2){
        // Pack left and right as real and imaginary inputs. Sum the
        // positive and negative bins to cancel the stereo cross terms.
        for(let i=0,j=0;i<n;i++){
            re[j]=left[p+i]*(1-cos[i]);
            im[j]=right[p+i]*(1-cos[i]);
            let bit=n/2;
            while(j&bit){j^=bit;bit>>=1}
            j|=bit;
        }
        for(let half=1;half<n;half*=2){
            for(let base=0;base<n;base+=2*half){
                for(let i=0;i<half;i++){
                    const a=base+i,b=a+half,k=i*n/(2*half);
                    const x=cos[k]*re[b]-sin[k]*im[b],y=cos[k]*im[b]+sin[k]*re[b];
                    re[b]=re[a]-x;im[b]=im[a]-y;
                    re[a]+=x;im[a]+=y;
                }
            }
        }
        for(let i=1,band=0;i<n/2;i++){
            while(i*rate/n>edges[band])band++;
            power[band]+=re[i]**2+im[i]**2+re[n-i]**2+im[n-i]**2;
        }
    }
    const sum=power.reduce((a,b)=>a+b);
    return power.map(x=>+(100*x/sum).toFixed(2));
}

if(typeof module!=='undefined' && require.main===module){
    const wav=require('node:fs').readFileSync(process.argv[2]);
    if(wav.toString('ascii',36,40)!=='data'||wav.readUInt16LE(20)!==1||
        wav.readUInt16LE(22)!==2||wav.readUInt16LE(34)!==16)throw Error('Expected stereo PCM16 with 44-byte header');
    const left=Float32Array.from({length:(wav.length-44)/4},(_,i)=>wav.readInt16LE(44+i*4)/32768);
    console.log(audioSpectrum(left,left.map((_,i)=>wav.readInt16LE(46+i*4)/32768),wav.readUInt32LE(24)));
}
