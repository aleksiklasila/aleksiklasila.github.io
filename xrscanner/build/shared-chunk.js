var _h={LEFT:0,MIDDLE:1,RIGHT:2,ROTATE:0,DOLLY:1,PAN:2},Dh={ROTATE:0,PAN:1,DOLLY_PAN:2,DOLLY_ROTATE:3},zo=0,fA=1,Vo=2;var uA=1,qo=2,ti=3,di=0,Bt=1,ii=2,ui=0,Gi=1,gA=2,pA=3,mA=4,jo=5,Mi=100,Wo=101,Ko=102,Jo=103,Yo=104,Xo=200,Zo=201,$o=202,ec=203,ka=204,La=205,tc=206,ic=207,nc=208,ac=209,sc=210,rc=211,Ac=212,oc=213,cc=214,ds=0,fs=1,us=2,Hi=3,gs=4,ps=5,ms=6,Is=7,IA=0,hc=1,lc=2,gi=0,dc=1,fc=2,uc=3,gc=4,pc=5,mc=6,Ic=7;var bA=300,ji=301,Wi=302,bs=303,Es=304,aa=306,Oa=1e3,xi=1001,Ga=1002,Nt=1003,bc=1004;var sa=1005;var Vt=1006,Cs=1007;var Di=1008;var Wt=1009,EA=1010,CA=1011,Bn=1012,ys=1013,Qi=1014,ni=1015,xn=1016,Bs=1017,xs=1018,Mn=1020,yA=35902,BA=35899,xA=1021,MA=1022,kt=1023,gn=1026,Sn=1027,SA=1028,Ms=1029,vA=1030,Ss=1031;var vs=1033,ra=33776,Aa=33777,oa=33778,ca=33779,ws=35840,_s=35841,Ds=35842,Qs=35843,Ts=36196,Rs=37492,Fs=37496,Us=37808,Ns=37809,Ps=37810,ks=37811,Ls=37812,Os=37813,Gs=37814,Hs=37815,zs=37816,Vs=37817,qs=37818,js=37819,Ws=37820,Ks=37821,Js=36492,Ys=36494,Xs=36495,Zs=36283,$s=36284,er=36285,tr=36286;var On=2300,Ha=2301,Pa=2302,Or=2400,Gr=2401,Hr=2402;var Ec=3200,Cc=3201;var wA=0,yc=1,pi="",Dt="srgb",zi="srgb-linear",Gn="linear",Je="srgb";var Li=7680;var zr=519,Bc=512,xc=513,Mc=514,_A=515,Sc=516,vc=517,wc=518,_c=519,Vr=35044,Qh=35048;var DA="300 es",zt=2e3,Hn=2001;var Zt=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i===void 0?!1:i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let a=i[e];if(a!==void 0){let s=a.indexOf(t);s!==-1&&a.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let a=i.slice(0);for(let s=0,r=a.length;s<r;s++)a[s].call(this,e);e.target=null}}},pt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],go=1234567,kn=Math.PI/180,pn=180/Math.PI;function vn(){let n=Math.random()*4294967295|0,e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(pt[n&255]+pt[n>>8&255]+pt[n>>16&255]+pt[n>>24&255]+"-"+pt[e&255]+pt[e>>8&255]+"-"+pt[e>>16&15|64]+pt[e>>24&255]+"-"+pt[t&63|128]+pt[t>>8&255]+"-"+pt[t>>16&255]+pt[t>>24&255]+pt[i&255]+pt[i>>8&255]+pt[i>>16&255]+pt[i>>24&255]).toLowerCase()}function He(n,e,t){return Math.max(e,Math.min(t,n))}function QA(n,e){return(n%e+e)%e}function Th(n,e,t,i,a){return i+(n-e)*(a-i)/(t-e)}function Rh(n,e,t){return n!==e?(t-n)/(e-n):0}function Ln(n,e,t){return(1-t)*n+t*e}function Fh(n,e,t,i){return Ln(n,e,1-Math.exp(-t*i))}function Uh(n,e=1){return e-Math.abs(QA(n,e*2)-e)}function Nh(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*(3-2*n))}function Ph(n,e,t){return n<=e?0:n>=t?1:(n=(n-e)/(t-e),n*n*n*(n*(n*6-15)+10))}function kh(n,e){return n+Math.floor(Math.random()*(e-n+1))}function Lh(n,e){return n+Math.random()*(e-n)}function Oh(n){return n*(.5-Math.random())}function Gh(n){n!==void 0&&(go=n);let e=go+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}function Hh(n){return n*kn}function zh(n){return n*pn}function Vh(n){return(n&n-1)===0&&n!==0}function qh(n){return Math.pow(2,Math.ceil(Math.log(n)/Math.LN2))}function jh(n){return Math.pow(2,Math.floor(Math.log(n)/Math.LN2))}function Wh(n,e,t,i,a){let s=Math.cos,r=Math.sin,A=s(t/2),o=r(t/2),c=s((e+i)/2),l=r((e+i)/2),d=s((e-i)/2),m=r((e-i)/2),u=s((i-e)/2),f=r((i-e)/2);switch(a){case"XYX":n.set(A*l,o*d,o*m,A*c);break;case"YZY":n.set(o*m,A*l,o*d,A*c);break;case"ZXZ":n.set(o*d,o*m,A*l,A*c);break;case"XZX":n.set(A*l,o*f,o*u,A*c);break;case"YXY":n.set(o*u,A*l,o*f,A*c);break;case"ZYZ":n.set(o*f,o*u,A*l,A*c);break;default:console.warn("THREE.MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: "+a)}}function fn(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return n/4294967295;case Uint16Array:return n/65535;case Uint8Array:return n/255;case Int32Array:return Math.max(n/2147483647,-1);case Int16Array:return Math.max(n/32767,-1);case Int8Array:return Math.max(n/127,-1);default:throw new Error("Invalid component type.")}}function yt(n,e){switch(e.constructor){case Float32Array:return n;case Uint32Array:return Math.round(n*4294967295);case Uint16Array:return Math.round(n*65535);case Uint8Array:return Math.round(n*255);case Int32Array:return Math.round(n*2147483647);case Int16Array:return Math.round(n*32767);case Int8Array:return Math.round(n*127);default:throw new Error("Invalid component type.")}}var Kh={DEG2RAD:kn,RAD2DEG:pn,generateUUID:vn,clamp:He,euclideanModulo:QA,mapLinear:Th,inverseLerp:Rh,lerp:Ln,damp:Fh,pingpong:Uh,smoothstep:Nh,smootherstep:Ph,randInt:kh,randFloat:Lh,randFloatSpread:Oh,seededRandom:Gh,degToRad:Hh,radToDeg:zh,isPowerOfTwo:Vh,ceilPowerOfTwo:qh,floorPowerOfTwo:jh,setQuaternionFromProperEuler:Wh,normalize:yt,denormalize:fn},ze=class n{constructor(e=0,t=0){n.prototype.isVector2=!0,this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,a=e.elements;return this.x=a[0]*t+a[3]*i+a[6],this.y=a[1]*t+a[4]*i+a[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(He(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),a=Math.sin(t),s=this.x-e.x,r=this.y-e.y;return this.x=s*i-r*a+e.x,this.y=s*a+r*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},fi=class{constructor(e=0,t=0,i=0,a=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=a}static slerpFlat(e,t,i,a,s,r,A){let o=i[a+0],c=i[a+1],l=i[a+2],d=i[a+3],m=s[r+0],u=s[r+1],f=s[r+2],p=s[r+3];if(A===0){e[t+0]=o,e[t+1]=c,e[t+2]=l,e[t+3]=d;return}if(A===1){e[t+0]=m,e[t+1]=u,e[t+2]=f,e[t+3]=p;return}if(d!==p||o!==m||c!==u||l!==f){let g=1-A,h=o*m+c*u+l*f+d*p,I=h>=0?1:-1,E=1-h*h;if(E>Number.EPSILON){let C=Math.sqrt(E),M=Math.atan2(C,h*I);g=Math.sin(g*M)/C,A=Math.sin(A*M)/C}let b=A*I;if(o=o*g+m*b,c=c*g+u*b,l=l*g+f*b,d=d*g+p*b,g===1-A){let C=1/Math.sqrt(o*o+c*c+l*l+d*d);o*=C,c*=C,l*=C,d*=C}}e[t]=o,e[t+1]=c,e[t+2]=l,e[t+3]=d}static multiplyQuaternionsFlat(e,t,i,a,s,r){let A=i[a],o=i[a+1],c=i[a+2],l=i[a+3],d=s[r],m=s[r+1],u=s[r+2],f=s[r+3];return e[t]=A*f+l*d+o*u-c*m,e[t+1]=o*f+l*m+c*d-A*u,e[t+2]=c*f+l*u+A*m-o*d,e[t+3]=l*f-A*d-o*m-c*u,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,a){return this._x=e,this._y=t,this._z=i,this._w=a,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,a=e._y,s=e._z,r=e._order,A=Math.cos,o=Math.sin,c=A(i/2),l=A(a/2),d=A(s/2),m=o(i/2),u=o(a/2),f=o(s/2);switch(r){case"XYZ":this._x=m*l*d+c*u*f,this._y=c*u*d-m*l*f,this._z=c*l*f+m*u*d,this._w=c*l*d-m*u*f;break;case"YXZ":this._x=m*l*d+c*u*f,this._y=c*u*d-m*l*f,this._z=c*l*f-m*u*d,this._w=c*l*d+m*u*f;break;case"ZXY":this._x=m*l*d-c*u*f,this._y=c*u*d+m*l*f,this._z=c*l*f+m*u*d,this._w=c*l*d-m*u*f;break;case"ZYX":this._x=m*l*d-c*u*f,this._y=c*u*d+m*l*f,this._z=c*l*f-m*u*d,this._w=c*l*d+m*u*f;break;case"YZX":this._x=m*l*d+c*u*f,this._y=c*u*d+m*l*f,this._z=c*l*f-m*u*d,this._w=c*l*d-m*u*f;break;case"XZY":this._x=m*l*d-c*u*f,this._y=c*u*d-m*l*f,this._z=c*l*f+m*u*d,this._w=c*l*d+m*u*f;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+r)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,a=Math.sin(i);return this._x=e.x*a,this._y=e.y*a,this._z=e.z*a,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],a=t[4],s=t[8],r=t[1],A=t[5],o=t[9],c=t[2],l=t[6],d=t[10],m=i+A+d;if(m>0){let u=.5/Math.sqrt(m+1);this._w=.25/u,this._x=(l-o)*u,this._y=(s-c)*u,this._z=(r-a)*u}else if(i>A&&i>d){let u=2*Math.sqrt(1+i-A-d);this._w=(l-o)/u,this._x=.25*u,this._y=(a+r)/u,this._z=(s+c)/u}else if(A>d){let u=2*Math.sqrt(1+A-i-d);this._w=(s-c)/u,this._x=(a+r)/u,this._y=.25*u,this._z=(o+l)/u}else{let u=2*Math.sqrt(1+d-i-A);this._w=(r-a)/u,this._x=(s+c)/u,this._y=(o+l)/u,this._z=.25*u}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(He(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let a=Math.min(1,t/i);return this.slerp(e,a),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,a=e._y,s=e._z,r=e._w,A=t._x,o=t._y,c=t._z,l=t._w;return this._x=i*l+r*A+a*c-s*o,this._y=a*l+r*o+s*A-i*c,this._z=s*l+r*c+i*o-a*A,this._w=r*l-i*A-a*o-s*c,this._onChangeCallback(),this}slerp(e,t){if(t===0)return this;if(t===1)return this.copy(e);let i=this._x,a=this._y,s=this._z,r=this._w,A=r*e._w+i*e._x+a*e._y+s*e._z;if(A<0?(this._w=-e._w,this._x=-e._x,this._y=-e._y,this._z=-e._z,A=-A):this.copy(e),A>=1)return this._w=r,this._x=i,this._y=a,this._z=s,this;let o=1-A*A;if(o<=Number.EPSILON){let u=1-t;return this._w=u*r+t*this._w,this._x=u*i+t*this._x,this._y=u*a+t*this._y,this._z=u*s+t*this._z,this.normalize(),this}let c=Math.sqrt(o),l=Math.atan2(c,A),d=Math.sin((1-t)*l)/c,m=Math.sin(t*l)/c;return this._w=r*d+this._w*m,this._x=i*d+this._x*m,this._y=a*d+this._y*m,this._z=s*d+this._z*m,this._onChangeCallback(),this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),a=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(a*Math.sin(e),a*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},F=class n{constructor(e=0,t=0,i=0){n.prototype.isVector3=!0,this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(po.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(po.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,a=this.z,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6]*a,this.y=s[1]*t+s[4]*i+s[7]*a,this.z=s[2]*t+s[5]*i+s[8]*a,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,a=this.z,s=e.elements,r=1/(s[3]*t+s[7]*i+s[11]*a+s[15]);return this.x=(s[0]*t+s[4]*i+s[8]*a+s[12])*r,this.y=(s[1]*t+s[5]*i+s[9]*a+s[13])*r,this.z=(s[2]*t+s[6]*i+s[10]*a+s[14])*r,this}applyQuaternion(e){let t=this.x,i=this.y,a=this.z,s=e.x,r=e.y,A=e.z,o=e.w,c=2*(r*a-A*i),l=2*(A*t-s*a),d=2*(s*i-r*t);return this.x=t+o*c+r*d-A*l,this.y=i+o*l+A*c-s*d,this.z=a+o*d+s*l-r*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,a=this.z,s=e.elements;return this.x=s[0]*t+s[4]*i+s[8]*a,this.y=s[1]*t+s[5]*i+s[9]*a,this.z=s[2]*t+s[6]*i+s[10]*a,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this.z=He(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this.z=He(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,a=e.y,s=e.z,r=t.x,A=t.y,o=t.z;return this.x=a*o-s*A,this.y=s*r-i*o,this.z=i*A-a*r,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return mr.copy(this).projectOnVector(e),this.sub(mr)}reflect(e){return this.sub(mr.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(He(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,a=this.z-e.z;return t*t+i*i+a*a}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let a=Math.sin(t)*e;return this.x=a*Math.sin(i),this.y=Math.cos(t)*e,this.z=a*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),a=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=a,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},mr=new F,po=new fi,Ue=class n{constructor(e,t,i,a,s,r,A,o,c){n.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,a,s,r,A,o,c)}set(e,t,i,a,s,r,A,o,c){let l=this.elements;return l[0]=e,l[1]=a,l[2]=A,l[3]=t,l[4]=s,l[5]=o,l[6]=i,l[7]=r,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,a=t.elements,s=this.elements,r=i[0],A=i[3],o=i[6],c=i[1],l=i[4],d=i[7],m=i[2],u=i[5],f=i[8],p=a[0],g=a[3],h=a[6],I=a[1],E=a[4],b=a[7],C=a[2],M=a[5],v=a[8];return s[0]=r*p+A*I+o*C,s[3]=r*g+A*E+o*M,s[6]=r*h+A*b+o*v,s[1]=c*p+l*I+d*C,s[4]=c*g+l*E+d*M,s[7]=c*h+l*b+d*v,s[2]=m*p+u*I+f*C,s[5]=m*g+u*E+f*M,s[8]=m*h+u*b+f*v,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],l=e[8];return t*r*l-t*A*c-i*s*l+i*A*o+a*s*c-a*r*o}invert(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],l=e[8],d=l*r-A*c,m=A*o-l*s,u=c*s-r*o,f=t*d+i*m+a*u;if(f===0)return this.set(0,0,0,0,0,0,0,0,0);let p=1/f;return e[0]=d*p,e[1]=(a*c-l*i)*p,e[2]=(A*i-a*r)*p,e[3]=m*p,e[4]=(l*t-a*o)*p,e[5]=(a*s-A*t)*p,e[6]=u*p,e[7]=(i*o-c*t)*p,e[8]=(r*t-i*s)*p,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,a,s,r,A){let o=Math.cos(s),c=Math.sin(s);return this.set(i*o,i*c,-i*(o*r+c*A)+r+e,-a*c,a*o,-a*(-c*r+o*A)+A+t,0,0,1),this}scale(e,t){return this.premultiply(Ir.makeScale(e,t)),this}rotate(e){return this.premultiply(Ir.makeRotation(-e)),this}translate(e,t){return this.premultiply(Ir.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let a=0;a<9;a++)if(t[a]!==i[a])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Ir=new Ue;function TA(n){for(let e=n.length-1;e>=0;--e)if(n[e]>=65535)return!0;return!1}function zn(n){return document.createElementNS("http://www.w3.org/1999/xhtml",n)}function Dc(){let n=zn("canvas");return n.style.display="block",n}var mo={};function mn(n){n in mo||(mo[n]=!0,console.warn(n))}function Qc(n,e,t){return new Promise(function(i,a){function s(){switch(n.clientWaitSync(e,n.SYNC_FLUSH_COMMANDS_BIT,0)){case n.WAIT_FAILED:a();break;case n.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:i()}}setTimeout(s,t)})}var Io=new Ue().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),bo=new Ue().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Jh(){let n={enabled:!0,workingColorSpace:zi,spaces:{},convert:function(a,s,r){return this.enabled===!1||s===r||!s||!r||(this.spaces[s].transfer===Je&&(a.r=li(a.r),a.g=li(a.g),a.b=li(a.b)),this.spaces[s].primaries!==this.spaces[r].primaries&&(a.applyMatrix3(this.spaces[s].toXYZ),a.applyMatrix3(this.spaces[r].fromXYZ)),this.spaces[r].transfer===Je&&(a.r=un(a.r),a.g=un(a.g),a.b=un(a.b))),a},workingToColorSpace:function(a,s){return this.convert(a,this.workingColorSpace,s)},colorSpaceToWorking:function(a,s){return this.convert(a,s,this.workingColorSpace)},getPrimaries:function(a){return this.spaces[a].primaries},getTransfer:function(a){return a===pi?Gn:this.spaces[a].transfer},getToneMappingMode:function(a){return this.spaces[a].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(a,s=this.workingColorSpace){return a.fromArray(this.spaces[s].luminanceCoefficients)},define:function(a){Object.assign(this.spaces,a)},_getMatrix:function(a,s,r){return a.copy(this.spaces[s].toXYZ).multiply(this.spaces[r].fromXYZ)},_getDrawingBufferColorSpace:function(a){return this.spaces[a].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(a=this.workingColorSpace){return this.spaces[a].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(a,s){return mn("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),n.workingToColorSpace(a,s)},toWorkingColorSpace:function(a,s){return mn("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),n.colorSpaceToWorking(a,s)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return n.define({[zi]:{primaries:e,whitePoint:i,transfer:Gn,toXYZ:Io,fromXYZ:bo,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:Dt},outputColorSpaceConfig:{drawingBufferColorSpace:Dt}},[Dt]:{primaries:e,whitePoint:i,transfer:Je,toXYZ:Io,fromXYZ:bo,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:Dt}}}),n}var qe=Jh();function li(n){return n<.04045?n*.0773993808:Math.pow(n*.9478672986+.0521327014,2.4)}function un(n){return n<.0031308?n*12.92:1.055*Math.pow(n,.41666)-.055}var en,za=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{en===void 0&&(en=zn("canvas")),en.width=e.width,en.height=e.height;let a=en.getContext("2d");e instanceof ImageData?a.putImageData(e,0,0):a.drawImage(e,0,0,e.width,e.height),i=en}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=zn("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let a=i.getImageData(0,0,e.width,e.height),s=a.data;for(let r=0;r<s.length;r++)s[r]=li(s[r]/255)*255;return i.putImageData(a,0,0),t}else if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(li(t[i]/255)*255):t[i]=li(t[i]);return{data:t,width:e.width,height:e.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},Yh=0,In=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Yh++}),this.uuid=vn(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):t instanceof VideoFrame?e.set(t.displayHeight,t.displayWidth,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},a=this.data;if(a!==null){let s;if(Array.isArray(a)){s=[];for(let r=0,A=a.length;r<A;r++)a[r].isDataTexture?s.push(br(a[r].image)):s.push(br(a[r]))}else s=br(a);i.url=s}return t||(e.images[this.uuid]=i),i}};function br(n){return typeof HTMLImageElement<"u"&&n instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&n instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&n instanceof ImageBitmap?za.getDataURL(n):n.data?{data:Array.from(n.data),width:n.width,height:n.height,type:n.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var Xh=0,Er=new F,Mt=class n extends Zt{constructor(e=n.DEFAULT_IMAGE,t=n.DEFAULT_MAPPING,i=xi,a=xi,s=Vt,r=Di,A=kt,o=Wt,c=n.DEFAULT_ANISOTROPY,l=pi){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Xh++}),this.uuid=vn(),this.name="",this.source=new In(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=a,this.magFilter=s,this.minFilter=r,this.anisotropy=c,this.format=A,this.internalFormat=null,this.type=o,this.offset=new ze(0,0),this.repeat=new ze(1,1),this.center=new ze(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ue,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=l,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(Er).x}get height(){return this.source.getSize(Er).y}get depth(){return this.source.getSize(Er).z}get image(){return this.source.data}set image(e=null){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let a=this[t];if(a===void 0){console.warn(`THREE.Texture.setValues(): property '${t}' does not exist.`);continue}a&&i&&a.isVector2&&i.isVector2||a&&i&&a.isVector3&&i.isVector3||a&&i&&a.isMatrix3&&i.isMatrix3?a.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==bA)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Oa:e.x=e.x-Math.floor(e.x);break;case xi:e.x=e.x<0?0:1;break;case Ga:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case Oa:e.y=e.y-Math.floor(e.y);break;case xi:e.y=e.y<0?0:1;break;case Ga:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Mt.DEFAULT_IMAGE=null;Mt.DEFAULT_MAPPING=bA;Mt.DEFAULT_ANISOTROPY=1;var rt=class n{constructor(e=0,t=0,i=0,a=1){n.prototype.isVector4=!0,this.x=e,this.y=t,this.z=i,this.w=a}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,a){return this.x=e,this.y=t,this.z=i,this.w=a,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,a=this.z,s=this.w,r=e.elements;return this.x=r[0]*t+r[4]*i+r[8]*a+r[12]*s,this.y=r[1]*t+r[5]*i+r[9]*a+r[13]*s,this.z=r[2]*t+r[6]*i+r[10]*a+r[14]*s,this.w=r[3]*t+r[7]*i+r[11]*a+r[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,a,s,o=e.elements,c=o[0],l=o[4],d=o[8],m=o[1],u=o[5],f=o[9],p=o[2],g=o[6],h=o[10];if(Math.abs(l-m)<.01&&Math.abs(d-p)<.01&&Math.abs(f-g)<.01){if(Math.abs(l+m)<.1&&Math.abs(d+p)<.1&&Math.abs(f+g)<.1&&Math.abs(c+u+h-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let E=(c+1)/2,b=(u+1)/2,C=(h+1)/2,M=(l+m)/4,v=(d+p)/4,w=(f+g)/4;return E>b&&E>C?E<.01?(i=0,a=.707106781,s=.707106781):(i=Math.sqrt(E),a=M/i,s=v/i):b>C?b<.01?(i=.707106781,a=0,s=.707106781):(a=Math.sqrt(b),i=M/a,s=w/a):C<.01?(i=.707106781,a=.707106781,s=0):(s=Math.sqrt(C),i=v/s,a=w/s),this.set(i,a,s,t),this}let I=Math.sqrt((g-f)*(g-f)+(d-p)*(d-p)+(m-l)*(m-l));return Math.abs(I)<.001&&(I=1),this.x=(g-f)/I,this.y=(d-p)/I,this.z=(m-l)/I,this.w=Math.acos((c+u+h-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=He(this.x,e.x,t.x),this.y=He(this.y,e.y,t.y),this.z=He(this.z,e.z,t.z),this.w=He(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=He(this.x,e,t),this.y=He(this.y,e,t),this.z=He(this.z,e,t),this.w=He(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(He(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Va=class extends Zt{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Vt,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new rt(0,0,e,t),this.scissorTest=!1,this.viewport=new rt(0,0,e,t);let a={width:e,height:t,depth:i.depth},s=new Mt(a);this.textures=[];let r=i.count;for(let A=0;A<r;A++)this.textures[A]=s.clone(),this.textures[A].isRenderTargetTexture=!0,this.textures[A].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview}_setTextureOptions(e={}){let t={minFilter:Vt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let a=0,s=this.textures.length;a<s;a++)this.textures[a].image.width=e,this.textures[a].image.height=t,this.textures[a].image.depth=i,this.textures[a].isArrayTexture=this.textures[a].image.depth>1;this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let a=Object.assign({},e.textures[t].image);this.textures[t].source=new In(a)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}},$t=class extends Va{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},Vn=class extends Mt{constructor(e=null,t=1,i=1,a=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:a},this.magFilter=Nt,this.minFilter=Nt,this.wrapR=xi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var qa=class extends Mt{constructor(e=null,t=1,i=1,a=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:a},this.magFilter=Nt,this.minFilter=Nt,this.wrapR=xi,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var Si=class{constructor(e=new F(1/0,1/0,1/0),t=new F(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(Ot.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(Ot.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=Ot.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let s=i.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let r=0,A=s.count;r<A;r++)e.isMesh===!0?e.getVertexPosition(r,Ot):Ot.fromBufferAttribute(s,r),Ot.applyMatrix4(e.matrixWorld),this.expandByPoint(Ot);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),ga.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),ga.copy(i.boundingBox)),ga.applyMatrix4(e.matrixWorld),this.union(ga)}let a=e.children;for(let s=0,r=a.length;s<r;s++)this.expandByObject(a[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Ot),Ot.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Rn),pa.subVectors(this.max,Rn),tn.subVectors(e.a,Rn),nn.subVectors(e.b,Rn),an.subVectors(e.c,Rn),mi.subVectors(nn,tn),Ii.subVectors(an,nn),Ui.subVectors(tn,an);let t=[0,-mi.z,mi.y,0,-Ii.z,Ii.y,0,-Ui.z,Ui.y,mi.z,0,-mi.x,Ii.z,0,-Ii.x,Ui.z,0,-Ui.x,-mi.y,mi.x,0,-Ii.y,Ii.x,0,-Ui.y,Ui.x,0];return!Cr(t,tn,nn,an,pa)||(t=[1,0,0,0,1,0,0,0,1],!Cr(t,tn,nn,an,pa))?!1:(ma.crossVectors(mi,Ii),t=[ma.x,ma.y,ma.z],Cr(t,tn,nn,an,pa))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ot).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(Ot).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(ri[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),ri[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),ri[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),ri[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),ri[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),ri[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),ri[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),ri[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(ri),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},ri=[new F,new F,new F,new F,new F,new F,new F,new F],Ot=new F,ga=new Si,tn=new F,nn=new F,an=new F,mi=new F,Ii=new F,Ui=new F,Rn=new F,pa=new F,ma=new F,Ni=new F;function Cr(n,e,t,i,a){for(let s=0,r=n.length-3;s<=r;s+=3){Ni.fromArray(n,s);let A=a.x*Math.abs(Ni.x)+a.y*Math.abs(Ni.y)+a.z*Math.abs(Ni.z),o=e.dot(Ni),c=t.dot(Ni),l=i.dot(Ni);if(Math.max(-Math.max(o,c,l),Math.min(o,c,l))>A)return!1}return!0}var Zh=new Si,Fn=new F,yr=new F,vi=class{constructor(e=new F,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):Zh.setFromPoints(e).getCenter(i);let a=0;for(let s=0,r=e.length;s<r;s++)a=Math.max(a,i.distanceToSquared(e[s]));return this.radius=Math.sqrt(a),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Fn.subVectors(e,this.center);let t=Fn.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),a=(i-this.radius)*.5;this.center.addScaledVector(Fn,a/i),this.radius+=a}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(yr.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Fn.copy(e.center).add(yr)),this.expandByPoint(Fn.copy(e.center).sub(yr))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Ai=new F,Br=new F,Ia=new F,bi=new F,xr=new F,ba=new F,Mr=new F,Vi=class{constructor(e=new F,t=new F(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,Ai)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=Ai.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(Ai.copy(this.origin).addScaledVector(this.direction,t),Ai.distanceToSquared(e))}distanceSqToSegment(e,t,i,a){Br.copy(e).add(t).multiplyScalar(.5),Ia.copy(t).sub(e).normalize(),bi.copy(this.origin).sub(Br);let s=e.distanceTo(t)*.5,r=-this.direction.dot(Ia),A=bi.dot(this.direction),o=-bi.dot(Ia),c=bi.lengthSq(),l=Math.abs(1-r*r),d,m,u,f;if(l>0)if(d=r*o-A,m=r*A-o,f=s*l,d>=0)if(m>=-f)if(m<=f){let p=1/l;d*=p,m*=p,u=d*(d+r*m+2*A)+m*(r*d+m+2*o)+c}else m=s,d=Math.max(0,-(r*m+A)),u=-d*d+m*(m+2*o)+c;else m=-s,d=Math.max(0,-(r*m+A)),u=-d*d+m*(m+2*o)+c;else m<=-f?(d=Math.max(0,-(-r*s+A)),m=d>0?-s:Math.min(Math.max(-s,-o),s),u=-d*d+m*(m+2*o)+c):m<=f?(d=0,m=Math.min(Math.max(-s,-o),s),u=m*(m+2*o)+c):(d=Math.max(0,-(r*s+A)),m=d>0?s:Math.min(Math.max(-s,-o),s),u=-d*d+m*(m+2*o)+c);else m=r>0?-s:s,d=Math.max(0,-(r*m+A)),u=-d*d+m*(m+2*o)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,d),a&&a.copy(Br).addScaledVector(Ia,m),u}intersectSphere(e,t){Ai.subVectors(e.center,this.origin);let i=Ai.dot(this.direction),a=Ai.dot(Ai)-i*i,s=e.radius*e.radius;if(a>s)return null;let r=Math.sqrt(s-a),A=i-r,o=i+r;return o<0?null:A<0?this.at(o,t):this.at(A,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,a,s,r,A,o,c=1/this.direction.x,l=1/this.direction.y,d=1/this.direction.z,m=this.origin;return c>=0?(i=(e.min.x-m.x)*c,a=(e.max.x-m.x)*c):(i=(e.max.x-m.x)*c,a=(e.min.x-m.x)*c),l>=0?(s=(e.min.y-m.y)*l,r=(e.max.y-m.y)*l):(s=(e.max.y-m.y)*l,r=(e.min.y-m.y)*l),i>r||s>a||((s>i||isNaN(i))&&(i=s),(r<a||isNaN(a))&&(a=r),d>=0?(A=(e.min.z-m.z)*d,o=(e.max.z-m.z)*d):(A=(e.max.z-m.z)*d,o=(e.min.z-m.z)*d),i>o||A>a)||((A>i||i!==i)&&(i=A),(o<a||a!==a)&&(a=o),a<0)?null:this.at(i>=0?i:a,t)}intersectsBox(e){return this.intersectBox(e,Ai)!==null}intersectTriangle(e,t,i,a,s){xr.subVectors(t,e),ba.subVectors(i,e),Mr.crossVectors(xr,ba);let r=this.direction.dot(Mr),A;if(r>0){if(a)return null;A=1}else if(r<0)A=-1,r=-r;else return null;bi.subVectors(this.origin,e);let o=A*this.direction.dot(ba.crossVectors(bi,ba));if(o<0)return null;let c=A*this.direction.dot(xr.cross(bi));if(c<0||o+c>r)return null;let l=-A*bi.dot(Mr);return l<0?null:this.at(l/r,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},je=class n{constructor(e,t,i,a,s,r,A,o,c,l,d,m,u,f,p,g){n.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,a,s,r,A,o,c,l,d,m,u,f,p,g)}set(e,t,i,a,s,r,A,o,c,l,d,m,u,f,p,g){let h=this.elements;return h[0]=e,h[4]=t,h[8]=i,h[12]=a,h[1]=s,h[5]=r,h[9]=A,h[13]=o,h[2]=c,h[6]=l,h[10]=d,h[14]=m,h[3]=u,h[7]=f,h[11]=p,h[15]=g,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new n().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){let t=this.elements,i=e.elements,a=1/sn.setFromMatrixColumn(e,0).length(),s=1/sn.setFromMatrixColumn(e,1).length(),r=1/sn.setFromMatrixColumn(e,2).length();return t[0]=i[0]*a,t[1]=i[1]*a,t[2]=i[2]*a,t[3]=0,t[4]=i[4]*s,t[5]=i[5]*s,t[6]=i[6]*s,t[7]=0,t[8]=i[8]*r,t[9]=i[9]*r,t[10]=i[10]*r,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,a=e.y,s=e.z,r=Math.cos(i),A=Math.sin(i),o=Math.cos(a),c=Math.sin(a),l=Math.cos(s),d=Math.sin(s);if(e.order==="XYZ"){let m=r*l,u=r*d,f=A*l,p=A*d;t[0]=o*l,t[4]=-o*d,t[8]=c,t[1]=u+f*c,t[5]=m-p*c,t[9]=-A*o,t[2]=p-m*c,t[6]=f+u*c,t[10]=r*o}else if(e.order==="YXZ"){let m=o*l,u=o*d,f=c*l,p=c*d;t[0]=m+p*A,t[4]=f*A-u,t[8]=r*c,t[1]=r*d,t[5]=r*l,t[9]=-A,t[2]=u*A-f,t[6]=p+m*A,t[10]=r*o}else if(e.order==="ZXY"){let m=o*l,u=o*d,f=c*l,p=c*d;t[0]=m-p*A,t[4]=-r*d,t[8]=f+u*A,t[1]=u+f*A,t[5]=r*l,t[9]=p-m*A,t[2]=-r*c,t[6]=A,t[10]=r*o}else if(e.order==="ZYX"){let m=r*l,u=r*d,f=A*l,p=A*d;t[0]=o*l,t[4]=f*c-u,t[8]=m*c+p,t[1]=o*d,t[5]=p*c+m,t[9]=u*c-f,t[2]=-c,t[6]=A*o,t[10]=r*o}else if(e.order==="YZX"){let m=r*o,u=r*c,f=A*o,p=A*c;t[0]=o*l,t[4]=p-m*d,t[8]=f*d+u,t[1]=d,t[5]=r*l,t[9]=-A*l,t[2]=-c*l,t[6]=u*d+f,t[10]=m-p*d}else if(e.order==="XZY"){let m=r*o,u=r*c,f=A*o,p=A*c;t[0]=o*l,t[4]=-d,t[8]=c*l,t[1]=m*d+p,t[5]=r*l,t[9]=u*d-f,t[2]=f*d-u,t[6]=A*l,t[10]=p*d+m}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose($h,e,el)}lookAt(e,t,i){let a=this.elements;return wt.subVectors(e,t),wt.lengthSq()===0&&(wt.z=1),wt.normalize(),Ei.crossVectors(i,wt),Ei.lengthSq()===0&&(Math.abs(i.z)===1?wt.x+=1e-4:wt.z+=1e-4,wt.normalize(),Ei.crossVectors(i,wt)),Ei.normalize(),Ea.crossVectors(wt,Ei),a[0]=Ei.x,a[4]=Ea.x,a[8]=wt.x,a[1]=Ei.y,a[5]=Ea.y,a[9]=wt.y,a[2]=Ei.z,a[6]=Ea.z,a[10]=wt.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,a=t.elements,s=this.elements,r=i[0],A=i[4],o=i[8],c=i[12],l=i[1],d=i[5],m=i[9],u=i[13],f=i[2],p=i[6],g=i[10],h=i[14],I=i[3],E=i[7],b=i[11],C=i[15],M=a[0],v=a[4],w=a[8],B=a[12],x=a[1],D=a[5],T=a[9],P=a[13],O=a[2],G=a[6],k=a[10],J=a[14],H=a[3],X=a[7],ne=a[11],he=a[15];return s[0]=r*M+A*x+o*O+c*H,s[4]=r*v+A*D+o*G+c*X,s[8]=r*w+A*T+o*k+c*ne,s[12]=r*B+A*P+o*J+c*he,s[1]=l*M+d*x+m*O+u*H,s[5]=l*v+d*D+m*G+u*X,s[9]=l*w+d*T+m*k+u*ne,s[13]=l*B+d*P+m*J+u*he,s[2]=f*M+p*x+g*O+h*H,s[6]=f*v+p*D+g*G+h*X,s[10]=f*w+p*T+g*k+h*ne,s[14]=f*B+p*P+g*J+h*he,s[3]=I*M+E*x+b*O+C*H,s[7]=I*v+E*D+b*G+C*X,s[11]=I*w+E*T+b*k+C*ne,s[15]=I*B+E*P+b*J+C*he,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],a=e[8],s=e[12],r=e[1],A=e[5],o=e[9],c=e[13],l=e[2],d=e[6],m=e[10],u=e[14],f=e[3],p=e[7],g=e[11],h=e[15];return f*(+s*o*d-a*c*d-s*A*m+i*c*m+a*A*u-i*o*u)+p*(+t*o*u-t*c*m+s*r*m-a*r*u+a*c*l-s*o*l)+g*(+t*c*d-t*A*u-s*r*d+i*r*u+s*A*l-i*c*l)+h*(-a*A*l-t*o*d+t*A*m+a*r*d-i*r*m+i*o*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let a=this.elements;return e.isVector3?(a[12]=e.x,a[13]=e.y,a[14]=e.z):(a[12]=e,a[13]=t,a[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],a=e[2],s=e[3],r=e[4],A=e[5],o=e[6],c=e[7],l=e[8],d=e[9],m=e[10],u=e[11],f=e[12],p=e[13],g=e[14],h=e[15],I=d*g*c-p*m*c+p*o*u-A*g*u-d*o*h+A*m*h,E=f*m*c-l*g*c-f*o*u+r*g*u+l*o*h-r*m*h,b=l*p*c-f*d*c+f*A*u-r*p*u-l*A*h+r*d*h,C=f*d*o-l*p*o-f*A*m+r*p*m+l*A*g-r*d*g,M=t*I+i*E+a*b+s*C;if(M===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let v=1/M;return e[0]=I*v,e[1]=(p*m*s-d*g*s-p*a*u+i*g*u+d*a*h-i*m*h)*v,e[2]=(A*g*s-p*o*s+p*a*c-i*g*c-A*a*h+i*o*h)*v,e[3]=(d*o*s-A*m*s-d*a*c+i*m*c+A*a*u-i*o*u)*v,e[4]=E*v,e[5]=(l*g*s-f*m*s+f*a*u-t*g*u-l*a*h+t*m*h)*v,e[6]=(f*o*s-r*g*s-f*a*c+t*g*c+r*a*h-t*o*h)*v,e[7]=(r*m*s-l*o*s+l*a*c-t*m*c-r*a*u+t*o*u)*v,e[8]=b*v,e[9]=(f*d*s-l*p*s-f*i*u+t*p*u+l*i*h-t*d*h)*v,e[10]=(r*p*s-f*A*s+f*i*c-t*p*c-r*i*h+t*A*h)*v,e[11]=(l*A*s-r*d*s-l*i*c+t*d*c+r*i*u-t*A*u)*v,e[12]=C*v,e[13]=(l*p*a-f*d*a+f*i*m-t*p*m-l*i*g+t*d*g)*v,e[14]=(f*A*a-r*p*a-f*i*o+t*p*o+r*i*g-t*A*g)*v,e[15]=(r*d*a-l*A*a+l*i*o-t*d*o-r*i*m+t*A*m)*v,this}scale(e){let t=this.elements,i=e.x,a=e.y,s=e.z;return t[0]*=i,t[4]*=a,t[8]*=s,t[1]*=i,t[5]*=a,t[9]*=s,t[2]*=i,t[6]*=a,t[10]*=s,t[3]*=i,t[7]*=a,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],a=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,a))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),a=Math.sin(t),s=1-i,r=e.x,A=e.y,o=e.z,c=s*r,l=s*A;return this.set(c*r+i,c*A-a*o,c*o+a*A,0,c*A+a*o,l*A+i,l*o-a*r,0,c*o-a*A,l*o+a*r,s*o*o+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,a,s,r){return this.set(1,i,s,0,e,1,r,0,t,a,1,0,0,0,0,1),this}compose(e,t,i){let a=this.elements,s=t._x,r=t._y,A=t._z,o=t._w,c=s+s,l=r+r,d=A+A,m=s*c,u=s*l,f=s*d,p=r*l,g=r*d,h=A*d,I=o*c,E=o*l,b=o*d,C=i.x,M=i.y,v=i.z;return a[0]=(1-(p+h))*C,a[1]=(u+b)*C,a[2]=(f-E)*C,a[3]=0,a[4]=(u-b)*M,a[5]=(1-(m+h))*M,a[6]=(g+I)*M,a[7]=0,a[8]=(f+E)*v,a[9]=(g-I)*v,a[10]=(1-(m+p))*v,a[11]=0,a[12]=e.x,a[13]=e.y,a[14]=e.z,a[15]=1,this}decompose(e,t,i){let a=this.elements,s=sn.set(a[0],a[1],a[2]).length(),r=sn.set(a[4],a[5],a[6]).length(),A=sn.set(a[8],a[9],a[10]).length();this.determinant()<0&&(s=-s),e.x=a[12],e.y=a[13],e.z=a[14],Gt.copy(this);let c=1/s,l=1/r,d=1/A;return Gt.elements[0]*=c,Gt.elements[1]*=c,Gt.elements[2]*=c,Gt.elements[4]*=l,Gt.elements[5]*=l,Gt.elements[6]*=l,Gt.elements[8]*=d,Gt.elements[9]*=d,Gt.elements[10]*=d,t.setFromRotationMatrix(Gt),i.x=s,i.y=r,i.z=A,this}makePerspective(e,t,i,a,s,r,A=zt,o=!1){let c=this.elements,l=2*s/(t-e),d=2*s/(i-a),m=(t+e)/(t-e),u=(i+a)/(i-a),f,p;if(o)f=s/(r-s),p=r*s/(r-s);else if(A===zt)f=-(r+s)/(r-s),p=-2*r*s/(r-s);else if(A===Hn)f=-r/(r-s),p=-r*s/(r-s);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+A);return c[0]=l,c[4]=0,c[8]=m,c[12]=0,c[1]=0,c[5]=d,c[9]=u,c[13]=0,c[2]=0,c[6]=0,c[10]=f,c[14]=p,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,a,s,r,A=zt,o=!1){let c=this.elements,l=2/(t-e),d=2/(i-a),m=-(t+e)/(t-e),u=-(i+a)/(i-a),f,p;if(o)f=1/(r-s),p=r/(r-s);else if(A===zt)f=-2/(r-s),p=-(r+s)/(r-s);else if(A===Hn)f=-1/(r-s),p=-s/(r-s);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+A);return c[0]=l,c[4]=0,c[8]=0,c[12]=m,c[1]=0,c[5]=d,c[9]=0,c[13]=u,c[2]=0,c[6]=0,c[10]=f,c[14]=p,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let a=0;a<16;a++)if(t[a]!==i[a])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}},sn=new F,Gt=new je,$h=new F(0,0,0),el=new F(1,1,1),Ei=new F,Ea=new F,wt=new F,Eo=new je,Co=new fi,qt=class n{constructor(e=0,t=0,i=0,a=n.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=a}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,a=this._order){return this._x=e,this._y=t,this._z=i,this._order=a,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let a=e.elements,s=a[0],r=a[4],A=a[8],o=a[1],c=a[5],l=a[9],d=a[2],m=a[6],u=a[10];switch(t){case"XYZ":this._y=Math.asin(He(A,-1,1)),Math.abs(A)<.9999999?(this._x=Math.atan2(-l,u),this._z=Math.atan2(-r,s)):(this._x=Math.atan2(m,c),this._z=0);break;case"YXZ":this._x=Math.asin(-He(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(A,u),this._z=Math.atan2(o,c)):(this._y=Math.atan2(-d,s),this._z=0);break;case"ZXY":this._x=Math.asin(He(m,-1,1)),Math.abs(m)<.9999999?(this._y=Math.atan2(-d,u),this._z=Math.atan2(-r,c)):(this._y=0,this._z=Math.atan2(o,s));break;case"ZYX":this._y=Math.asin(-He(d,-1,1)),Math.abs(d)<.9999999?(this._x=Math.atan2(m,u),this._z=Math.atan2(o,s)):(this._x=0,this._z=Math.atan2(-r,c));break;case"YZX":this._z=Math.asin(He(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-d,s)):(this._x=0,this._y=Math.atan2(A,u));break;case"XZY":this._z=Math.asin(-He(r,-1,1)),Math.abs(r)<.9999999?(this._x=Math.atan2(m,c),this._y=Math.atan2(A,s)):(this._x=Math.atan2(-l,u),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return Eo.makeRotationFromQuaternion(e),this.setFromRotationMatrix(Eo,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Co.setFromEuler(this),this.setFromQuaternion(Co,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};qt.DEFAULT_ORDER="XYZ";var bn=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!==0}},tl=0,yo=new F,rn=new fi,oi=new je,Ca=new F,Un=new F,il=new F,nl=new fi,Bo=new F(1,0,0),xo=new F(0,1,0),Mo=new F(0,0,1),So={type:"added"},al={type:"removed"},An={type:"childadded",child:null},Sr={type:"childremoved",child:null},ut=class n extends Zt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:tl++}),this.uuid=vn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=n.DEFAULT_UP.clone();let e=new F,t=new qt,i=new fi,a=new F(1,1,1);function s(){i.setFromEuler(t,!1)}function r(){t.setFromQuaternion(i,void 0,!1)}t._onChange(s),i._onChange(r),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:a},modelViewMatrix:{value:new je},normalMatrix:{value:new Ue}}),this.matrix=new je,this.matrixWorld=new je,this.matrixAutoUpdate=n.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=n.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new bn,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return rn.setFromAxisAngle(e,t),this.quaternion.multiply(rn),this}rotateOnWorldAxis(e,t){return rn.setFromAxisAngle(e,t),this.quaternion.premultiply(rn),this}rotateX(e){return this.rotateOnAxis(Bo,e)}rotateY(e){return this.rotateOnAxis(xo,e)}rotateZ(e){return this.rotateOnAxis(Mo,e)}translateOnAxis(e,t){return yo.copy(e).applyQuaternion(this.quaternion),this.position.add(yo.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(Bo,e)}translateY(e){return this.translateOnAxis(xo,e)}translateZ(e){return this.translateOnAxis(Mo,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(oi.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Ca.copy(e):Ca.set(e,t,i);let a=this.parent;this.updateWorldMatrix(!0,!1),Un.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?oi.lookAt(Un,Ca,this.up):oi.lookAt(Ca,Un,this.up),this.quaternion.setFromRotationMatrix(oi),a&&(oi.extractRotation(a.matrixWorld),rn.setFromRotationMatrix(oi),this.quaternion.premultiply(rn.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(So),An.child=e,this.dispatchEvent(An),An.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(al),Sr.child=e,this.dispatchEvent(Sr),Sr.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),oi.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),oi.multiply(e.parent.matrixWorld)),e.applyMatrix4(oi),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(So),An.child=e,this.dispatchEvent(An),An.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,a=this.children.length;i<a;i++){let r=this.children[i].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let a=this.children;for(let s=0,r=a.length;s<r;s++)a[s].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Un,e,il),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Un,nl,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,a=t.length;i<a;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t){let i=this.parent;if(e===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),t===!0){let a=this.children;for(let s=0,r=a.length;s<r;s++)a[s].updateWorldMatrix(!1,!0)}}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let a={};a.uuid=this.uuid,a.type=this.type,this.name!==""&&(a.name=this.name),this.castShadow===!0&&(a.castShadow=!0),this.receiveShadow===!0&&(a.receiveShadow=!0),this.visible===!1&&(a.visible=!1),this.frustumCulled===!1&&(a.frustumCulled=!1),this.renderOrder!==0&&(a.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(a.userData=this.userData),a.layers=this.layers.mask,a.matrix=this.matrix.toArray(),a.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(a.matrixAutoUpdate=!1),this.isInstancedMesh&&(a.type="InstancedMesh",a.count=this.count,a.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(a.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(a.type="BatchedMesh",a.perObjectFrustumCulled=this.perObjectFrustumCulled,a.sortObjects=this.sortObjects,a.drawRanges=this._drawRanges,a.reservedRanges=this._reservedRanges,a.geometryInfo=this._geometryInfo.map(A=>({...A,boundingBox:A.boundingBox?A.boundingBox.toJSON():void 0,boundingSphere:A.boundingSphere?A.boundingSphere.toJSON():void 0})),a.instanceInfo=this._instanceInfo.map(A=>({...A})),a.availableInstanceIds=this._availableInstanceIds.slice(),a.availableGeometryIds=this._availableGeometryIds.slice(),a.nextIndexStart=this._nextIndexStart,a.nextVertexStart=this._nextVertexStart,a.geometryCount=this._geometryCount,a.maxInstanceCount=this._maxInstanceCount,a.maxVertexCount=this._maxVertexCount,a.maxIndexCount=this._maxIndexCount,a.geometryInitialized=this._geometryInitialized,a.matricesTexture=this._matricesTexture.toJSON(e),a.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(a.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(a.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(a.boundingBox=this.boundingBox.toJSON()));function s(A,o){return A[o.uuid]===void 0&&(A[o.uuid]=o.toJSON(e)),o.uuid}if(this.isScene)this.background&&(this.background.isColor?a.background=this.background.toJSON():this.background.isTexture&&(a.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(a.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){a.geometry=s(e.geometries,this.geometry);let A=this.geometry.parameters;if(A!==void 0&&A.shapes!==void 0){let o=A.shapes;if(Array.isArray(o))for(let c=0,l=o.length;c<l;c++){let d=o[c];s(e.shapes,d)}else s(e.shapes,o)}}if(this.isSkinnedMesh&&(a.bindMode=this.bindMode,a.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),a.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let A=[];for(let o=0,c=this.material.length;o<c;o++)A.push(s(e.materials,this.material[o]));a.material=A}else a.material=s(e.materials,this.material);if(this.children.length>0){a.children=[];for(let A=0;A<this.children.length;A++)a.children.push(this.children[A].toJSON(e).object)}if(this.animations.length>0){a.animations=[];for(let A=0;A<this.animations.length;A++){let o=this.animations[A];a.animations.push(s(e.animations,o))}}if(t){let A=r(e.geometries),o=r(e.materials),c=r(e.textures),l=r(e.images),d=r(e.shapes),m=r(e.skeletons),u=r(e.animations),f=r(e.nodes);A.length>0&&(i.geometries=A),o.length>0&&(i.materials=o),c.length>0&&(i.textures=c),l.length>0&&(i.images=l),d.length>0&&(i.shapes=d),m.length>0&&(i.skeletons=m),u.length>0&&(i.animations=u),f.length>0&&(i.nodes=f)}return i.object=a,i;function r(A){let o=[];for(let c in A){let l=A[c];delete l.metadata,o.push(l)}return o}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let a=e.children[i];this.add(a.clone())}return this}};ut.DEFAULT_UP=new F(0,1,0);ut.DEFAULT_MATRIX_AUTO_UPDATE=!0;ut.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Ht=new F,ci=new F,vr=new F,hi=new F,on=new F,cn=new F,vo=new F,wr=new F,_r=new F,Dr=new F,Qr=new rt,Tr=new rt,Rr=new rt,Bi=class n{constructor(e=new F,t=new F,i=new F){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,a){a.subVectors(i,t),Ht.subVectors(e,t),a.cross(Ht);let s=a.lengthSq();return s>0?a.multiplyScalar(1/Math.sqrt(s)):a.set(0,0,0)}static getBarycoord(e,t,i,a,s){Ht.subVectors(a,t),ci.subVectors(i,t),vr.subVectors(e,t);let r=Ht.dot(Ht),A=Ht.dot(ci),o=Ht.dot(vr),c=ci.dot(ci),l=ci.dot(vr),d=r*c-A*A;if(d===0)return s.set(0,0,0),null;let m=1/d,u=(c*o-A*l)*m,f=(r*l-A*o)*m;return s.set(1-u-f,f,u)}static containsPoint(e,t,i,a){return this.getBarycoord(e,t,i,a,hi)===null?!1:hi.x>=0&&hi.y>=0&&hi.x+hi.y<=1}static getInterpolation(e,t,i,a,s,r,A,o){return this.getBarycoord(e,t,i,a,hi)===null?(o.x=0,o.y=0,"z"in o&&(o.z=0),"w"in o&&(o.w=0),null):(o.setScalar(0),o.addScaledVector(s,hi.x),o.addScaledVector(r,hi.y),o.addScaledVector(A,hi.z),o)}static getInterpolatedAttribute(e,t,i,a,s,r){return Qr.setScalar(0),Tr.setScalar(0),Rr.setScalar(0),Qr.fromBufferAttribute(e,t),Tr.fromBufferAttribute(e,i),Rr.fromBufferAttribute(e,a),r.setScalar(0),r.addScaledVector(Qr,s.x),r.addScaledVector(Tr,s.y),r.addScaledVector(Rr,s.z),r}static isFrontFacing(e,t,i,a){return Ht.subVectors(i,t),ci.subVectors(e,t),Ht.cross(ci).dot(a)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,a){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[a]),this}setFromAttributeAndIndices(e,t,i,a){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,a),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Ht.subVectors(this.c,this.b),ci.subVectors(this.a,this.b),Ht.cross(ci).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return n.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return n.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,a,s){return n.getInterpolation(e,this.a,this.b,this.c,t,i,a,s)}containsPoint(e){return n.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return n.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,a=this.b,s=this.c,r,A;on.subVectors(a,i),cn.subVectors(s,i),wr.subVectors(e,i);let o=on.dot(wr),c=cn.dot(wr);if(o<=0&&c<=0)return t.copy(i);_r.subVectors(e,a);let l=on.dot(_r),d=cn.dot(_r);if(l>=0&&d<=l)return t.copy(a);let m=o*d-l*c;if(m<=0&&o>=0&&l<=0)return r=o/(o-l),t.copy(i).addScaledVector(on,r);Dr.subVectors(e,s);let u=on.dot(Dr),f=cn.dot(Dr);if(f>=0&&u<=f)return t.copy(s);let p=u*c-o*f;if(p<=0&&c>=0&&f<=0)return A=c/(c-f),t.copy(i).addScaledVector(cn,A);let g=l*f-u*d;if(g<=0&&d-l>=0&&u-f>=0)return vo.subVectors(s,a),A=(d-l)/(d-l+(u-f)),t.copy(a).addScaledVector(vo,A);let h=1/(g+p+m);return r=p*h,A=m*h,t.copy(i).addScaledVector(on,r).addScaledVector(cn,A)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},Tc={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ci={h:0,s:0,l:0},ya={h:0,s:0,l:0};function Fr(n,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?n+(e-n)*6*t:t<1/2?e:t<2/3?n+(e-n)*6*(2/3-t):n}var Le=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let a=e;a&&a.isColor?this.copy(a):typeof a=="number"?this.setHex(a):typeof a=="string"&&this.setStyle(a)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=Dt){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,qe.colorSpaceToWorking(this,t),this}setRGB(e,t,i,a=qe.workingColorSpace){return this.r=e,this.g=t,this.b=i,qe.colorSpaceToWorking(this,a),this}setHSL(e,t,i,a=qe.workingColorSpace){if(e=QA(e,1),t=He(t,0,1),i=He(i,0,1),t===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+t):i+t-i*t,r=2*i-s;this.r=Fr(r,s,e+1/3),this.g=Fr(r,s,e),this.b=Fr(r,s,e-1/3)}return qe.colorSpaceToWorking(this,a),this}setStyle(e,t=Dt){function i(s){s!==void 0&&parseFloat(s)<1&&console.warn("THREE.Color: Alpha component of "+e+" will be ignored.")}let a;if(a=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,r=a[1],A=a[2];switch(r){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(A))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:console.warn("THREE.Color: Unknown color model "+e)}}else if(a=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=a[1],r=s.length;if(r===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(r===6)return this.setHex(parseInt(s,16),t);console.warn("THREE.Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=Dt){let i=Tc[e.toLowerCase()];return i!==void 0?this.setHex(i,t):console.warn("THREE.Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=li(e.r),this.g=li(e.g),this.b=li(e.b),this}copyLinearToSRGB(e){return this.r=un(e.r),this.g=un(e.g),this.b=un(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=Dt){return qe.workingToColorSpace(mt.copy(this),e),Math.round(He(mt.r*255,0,255))*65536+Math.round(He(mt.g*255,0,255))*256+Math.round(He(mt.b*255,0,255))}getHexString(e=Dt){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=qe.workingColorSpace){qe.workingToColorSpace(mt.copy(this),t);let i=mt.r,a=mt.g,s=mt.b,r=Math.max(i,a,s),A=Math.min(i,a,s),o,c,l=(A+r)/2;if(A===r)o=0,c=0;else{let d=r-A;switch(c=l<=.5?d/(r+A):d/(2-r-A),r){case i:o=(a-s)/d+(a<s?6:0);break;case a:o=(s-i)/d+2;break;case s:o=(i-a)/d+4;break}o/=6}return e.h=o,e.s=c,e.l=l,e}getRGB(e,t=qe.workingColorSpace){return qe.workingToColorSpace(mt.copy(this),t),e.r=mt.r,e.g=mt.g,e.b=mt.b,e}getStyle(e=Dt){qe.workingToColorSpace(mt.copy(this),e);let t=mt.r,i=mt.g,a=mt.b;return e!==Dt?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${a.toFixed(3)})`:`rgb(${Math.round(t*255)},${Math.round(i*255)},${Math.round(a*255)})`}offsetHSL(e,t,i){return this.getHSL(Ci),this.setHSL(Ci.h+e,Ci.s+t,Ci.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(Ci),e.getHSL(ya);let i=Ln(Ci.h,ya.h,t),a=Ln(Ci.s,ya.s,t),s=Ln(Ci.l,ya.l,t);return this.setHSL(i,a,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,a=this.b,s=e.elements;return this.r=s[0]*t+s[3]*i+s[6]*a,this.g=s[1]*t+s[4]*i+s[7]*a,this.b=s[2]*t+s[5]*i+s[8]*a,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},mt=new Le;Le.NAMES=Tc;var sl=0,ei=class extends Zt{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:sl++}),this.uuid=vn(),this.name="",this.type="Material",this.blending=Gi,this.side=di,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=ka,this.blendDst=La,this.blendEquation=Mi,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Le(0,0,0),this.blendAlpha=0,this.depthFunc=Hi,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=zr,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Li,this.stencilZFail=Li,this.stencilZPass=Li,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){console.warn(`THREE.Material: parameter '${t}' has value of undefined.`);continue}let a=this[t];if(a===void 0){console.warn(`THREE.Material: '${t}' is not a property of THREE.${this.type}.`);continue}a&&a.isColor?a.set(i):a&&a.isVector3&&i&&i.isVector3?a.copy(i):this[t]=i}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==Gi&&(i.blending=this.blending),this.side!==di&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==ka&&(i.blendSrc=this.blendSrc),this.blendDst!==La&&(i.blendDst=this.blendDst),this.blendEquation!==Mi&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==Hi&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==zr&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Li&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Li&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Li&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData);function a(s){let r=[];for(let A in s){let o=s[A];delete o.metadata,r.push(o)}return r}if(t){let s=a(e.textures),r=a(e.images);s.length>0&&(i.textures=s),r.length>0&&(i.images=r)}return i}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let a=t.length;i=new Array(a);for(let s=0;s!==a;++s)i[s]=t[s].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}},qn=class extends ei{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Le(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new qt,this.combine=IA,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}};var ct=new F,Ba=new ze,rl=0,Qt=class{constructor(e,t,i=!1){if(Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:rl++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=Vr,this.updateRanges=[],this.gpuType=ni,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let a=0,s=this.itemSize;a<s;a++)this.array[e+a]=t.array[i+a];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Ba.fromBufferAttribute(this,t),Ba.applyMatrix3(e),this.setXY(t,Ba.x,Ba.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)ct.fromBufferAttribute(this,t),ct.applyMatrix3(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)ct.fromBufferAttribute(this,t),ct.applyMatrix4(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)ct.fromBufferAttribute(this,t),ct.applyNormalMatrix(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)ct.fromBufferAttribute(this,t),ct.transformDirection(e),this.setXYZ(t,ct.x,ct.y,ct.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=fn(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=yt(i,this.array)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=fn(t,this.array)),t}setX(e,t){return this.normalized&&(t=yt(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=fn(t,this.array)),t}setY(e,t){return this.normalized&&(t=yt(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=fn(t,this.array)),t}setZ(e,t){return this.normalized&&(t=yt(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=fn(t,this.array)),t}setW(e,t){return this.normalized&&(t=yt(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=yt(t,this.array),i=yt(i,this.array)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,a){return e*=this.itemSize,this.normalized&&(t=yt(t,this.array),i=yt(i,this.array),a=yt(a,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=a,this}setXYZW(e,t,i,a,s){return e*=this.itemSize,this.normalized&&(t=yt(t,this.array),i=yt(i,this.array),a=yt(a,this.array),s=yt(s,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=a,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==Vr&&(e.usage=this.usage),e}};var jn=class extends Qt{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var Wn=class extends Qt{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var Ye=class extends Qt{constructor(e,t,i){super(new Float32Array(e),t,i)}},Al=0,Ut=new je,Ur=new ut,hn=new F,_t=new Si,Nn=new Si,ft=new F,bt=class n extends Zt{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Al++}),this.uuid=vn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(TA(e)?Wn:jn)(e,1):this.index=e,this}setIndirect(e){return this.indirect=e,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new Ue().getNormalMatrix(e);i.applyNormalMatrix(s),i.needsUpdate=!0}let a=this.attributes.tangent;return a!==void 0&&(a.transformDirection(e),a.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(e){return Ut.makeRotationFromQuaternion(e),this.applyMatrix4(Ut),this}rotateX(e){return Ut.makeRotationX(e),this.applyMatrix4(Ut),this}rotateY(e){return Ut.makeRotationY(e),this.applyMatrix4(Ut),this}rotateZ(e){return Ut.makeRotationZ(e),this.applyMatrix4(Ut),this}translate(e,t,i){return Ut.makeTranslation(e,t,i),this.applyMatrix4(Ut),this}scale(e,t,i){return Ut.makeScale(e,t,i),this.applyMatrix4(Ut),this}lookAt(e){return Ur.lookAt(e),Ur.updateMatrix(),this.applyMatrix4(Ur.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(hn).negate(),this.translate(hn.x,hn.y,hn.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let a=0,s=e.length;a<s;a++){let r=e[a];i.push(r.x,r.y,r.z||0)}this.setAttribute("position",new Ye(i,3))}else{let i=Math.min(e.length,t.count);for(let a=0;a<i;a++){let s=e[a];t.setXYZ(a,s.x,s.y,s.z||0)}e.length>t.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Si);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new F(-1/0,-1/0,-1/0),new F(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,a=t.length;i<a;i++){let s=t[i];_t.setFromBufferAttribute(s),this.morphTargetsRelative?(ft.addVectors(this.boundingBox.min,_t.min),this.boundingBox.expandByPoint(ft),ft.addVectors(this.boundingBox.max,_t.max),this.boundingBox.expandByPoint(ft)):(this.boundingBox.expandByPoint(_t.min),this.boundingBox.expandByPoint(_t.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new vi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new F,1/0);return}if(e){let i=this.boundingSphere.center;if(_t.setFromBufferAttribute(e),t)for(let s=0,r=t.length;s<r;s++){let A=t[s];Nn.setFromBufferAttribute(A),this.morphTargetsRelative?(ft.addVectors(_t.min,Nn.min),_t.expandByPoint(ft),ft.addVectors(_t.max,Nn.max),_t.expandByPoint(ft)):(_t.expandByPoint(Nn.min),_t.expandByPoint(Nn.max))}_t.getCenter(i);let a=0;for(let s=0,r=e.count;s<r;s++)ft.fromBufferAttribute(e,s),a=Math.max(a,i.distanceToSquared(ft));if(t)for(let s=0,r=t.length;s<r;s++){let A=t[s],o=this.morphTargetsRelative;for(let c=0,l=A.count;c<l;c++)ft.fromBufferAttribute(A,c),o&&(hn.fromBufferAttribute(e,c),ft.add(hn)),a=Math.max(a,i.distanceToSquared(ft))}this.boundingSphere.radius=Math.sqrt(a),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}let i=t.position,a=t.normal,s=t.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new Qt(new Float32Array(4*i.count),4));let r=this.getAttribute("tangent"),A=[],o=[];for(let w=0;w<i.count;w++)A[w]=new F,o[w]=new F;let c=new F,l=new F,d=new F,m=new ze,u=new ze,f=new ze,p=new F,g=new F;function h(w,B,x){c.fromBufferAttribute(i,w),l.fromBufferAttribute(i,B),d.fromBufferAttribute(i,x),m.fromBufferAttribute(s,w),u.fromBufferAttribute(s,B),f.fromBufferAttribute(s,x),l.sub(c),d.sub(c),u.sub(m),f.sub(m);let D=1/(u.x*f.y-f.x*u.y);isFinite(D)&&(p.copy(l).multiplyScalar(f.y).addScaledVector(d,-u.y).multiplyScalar(D),g.copy(d).multiplyScalar(u.x).addScaledVector(l,-f.x).multiplyScalar(D),A[w].add(p),A[B].add(p),A[x].add(p),o[w].add(g),o[B].add(g),o[x].add(g))}let I=this.groups;I.length===0&&(I=[{start:0,count:e.count}]);for(let w=0,B=I.length;w<B;++w){let x=I[w],D=x.start,T=x.count;for(let P=D,O=D+T;P<O;P+=3)h(e.getX(P+0),e.getX(P+1),e.getX(P+2))}let E=new F,b=new F,C=new F,M=new F;function v(w){C.fromBufferAttribute(a,w),M.copy(C);let B=A[w];E.copy(B),E.sub(C.multiplyScalar(C.dot(B))).normalize(),b.crossVectors(M,B);let D=b.dot(o[w])<0?-1:1;r.setXYZW(w,E.x,E.y,E.z,D)}for(let w=0,B=I.length;w<B;++w){let x=I[w],D=x.start,T=x.count;for(let P=D,O=D+T;P<O;P+=3)v(e.getX(P+0)),v(e.getX(P+1)),v(e.getX(P+2))}}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0)i=new Qt(new Float32Array(t.count*3),3),this.setAttribute("normal",i);else for(let m=0,u=i.count;m<u;m++)i.setXYZ(m,0,0,0);let a=new F,s=new F,r=new F,A=new F,o=new F,c=new F,l=new F,d=new F;if(e)for(let m=0,u=e.count;m<u;m+=3){let f=e.getX(m+0),p=e.getX(m+1),g=e.getX(m+2);a.fromBufferAttribute(t,f),s.fromBufferAttribute(t,p),r.fromBufferAttribute(t,g),l.subVectors(r,s),d.subVectors(a,s),l.cross(d),A.fromBufferAttribute(i,f),o.fromBufferAttribute(i,p),c.fromBufferAttribute(i,g),A.add(l),o.add(l),c.add(l),i.setXYZ(f,A.x,A.y,A.z),i.setXYZ(p,o.x,o.y,o.z),i.setXYZ(g,c.x,c.y,c.z)}else for(let m=0,u=t.count;m<u;m+=3)a.fromBufferAttribute(t,m+0),s.fromBufferAttribute(t,m+1),r.fromBufferAttribute(t,m+2),l.subVectors(r,s),d.subVectors(a,s),l.cross(d),i.setXYZ(m+0,l.x,l.y,l.z),i.setXYZ(m+1,l.x,l.y,l.z),i.setXYZ(m+2,l.x,l.y,l.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)ft.fromBufferAttribute(e,t),ft.normalize(),e.setXYZ(t,ft.x,ft.y,ft.z)}toNonIndexed(){function e(A,o){let c=A.array,l=A.itemSize,d=A.normalized,m=new c.constructor(o.length*l),u=0,f=0;for(let p=0,g=o.length;p<g;p++){A.isInterleavedBufferAttribute?u=o[p]*A.data.stride+A.offset:u=o[p]*l;for(let h=0;h<l;h++)m[f++]=c[u++]}return new Qt(m,l,d)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new n,i=this.index.array,a=this.attributes;for(let A in a){let o=a[A],c=e(o,i);t.setAttribute(A,c)}let s=this.morphAttributes;for(let A in s){let o=[],c=s[A];for(let l=0,d=c.length;l<d;l++){let m=c[l],u=e(m,i);o.push(u)}t.morphAttributes[A]=o}t.morphTargetsRelative=this.morphTargetsRelative;let r=this.groups;for(let A=0,o=r.length;A<o;A++){let c=r[A];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0){let o=this.parameters;for(let c in o)o[c]!==void 0&&(e[c]=o[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let o in i){let c=i[o];e.data.attributes[o]=c.toJSON(e.data)}let a={},s=!1;for(let o in this.morphAttributes){let c=this.morphAttributes[o],l=[];for(let d=0,m=c.length;d<m;d++){let u=c[d];l.push(u.toJSON(e.data))}l.length>0&&(a[o]=l,s=!0)}s&&(e.data.morphAttributes=a,e.data.morphTargetsRelative=this.morphTargetsRelative);let r=this.groups;r.length>0&&(e.data.groups=JSON.parse(JSON.stringify(r)));let A=this.boundingSphere;return A!==null&&(e.data.boundingSphere=A.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let a=e.attributes;for(let c in a){let l=a[c];this.setAttribute(c,l.clone(t))}let s=e.morphAttributes;for(let c in s){let l=[],d=s[c];for(let m=0,u=d.length;m<u;m++)l.push(d[m].clone(t));this.morphAttributes[c]=l}this.morphTargetsRelative=e.morphTargetsRelative;let r=e.groups;for(let c=0,l=r.length;c<l;c++){let d=r[c];this.addGroup(d.start,d.count,d.materialIndex)}let A=e.boundingBox;A!==null&&(this.boundingBox=A.clone());let o=e.boundingSphere;return o!==null&&(this.boundingSphere=o.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}},wo=new je,Pi=new Vi,xa=new vi,_o=new F,Ma=new F,Sa=new F,va=new F,Nr=new F,wa=new F,Do=new F,_a=new F,Pt=class extends ut{constructor(e=new bt,t=new qn){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}getVertexPosition(e,t){let i=this.geometry,a=i.attributes.position,s=i.morphAttributes.position,r=i.morphTargetsRelative;t.fromBufferAttribute(a,e);let A=this.morphTargetInfluences;if(s&&A){wa.set(0,0,0);for(let o=0,c=s.length;o<c;o++){let l=A[o],d=s[o];l!==0&&(Nr.fromBufferAttribute(d,e),r?wa.addScaledVector(Nr,l):wa.addScaledVector(Nr.sub(t),l))}t.add(wa)}return t}raycast(e,t){let i=this.geometry,a=this.material,s=this.matrixWorld;a!==void 0&&(i.boundingSphere===null&&i.computeBoundingSphere(),xa.copy(i.boundingSphere),xa.applyMatrix4(s),Pi.copy(e.ray).recast(e.near),!(xa.containsPoint(Pi.origin)===!1&&(Pi.intersectSphere(xa,_o)===null||Pi.origin.distanceToSquared(_o)>(e.far-e.near)**2))&&(wo.copy(s).invert(),Pi.copy(e.ray).applyMatrix4(wo),!(i.boundingBox!==null&&Pi.intersectsBox(i.boundingBox)===!1)&&this._computeIntersections(e,t,Pi)))}_computeIntersections(e,t,i){let a,s=this.geometry,r=this.material,A=s.index,o=s.attributes.position,c=s.attributes.uv,l=s.attributes.uv1,d=s.attributes.normal,m=s.groups,u=s.drawRange;if(A!==null)if(Array.isArray(r))for(let f=0,p=m.length;f<p;f++){let g=m[f],h=r[g.materialIndex],I=Math.max(g.start,u.start),E=Math.min(A.count,Math.min(g.start+g.count,u.start+u.count));for(let b=I,C=E;b<C;b+=3){let M=A.getX(b),v=A.getX(b+1),w=A.getX(b+2);a=Da(this,h,e,i,c,l,d,M,v,w),a&&(a.faceIndex=Math.floor(b/3),a.face.materialIndex=g.materialIndex,t.push(a))}}else{let f=Math.max(0,u.start),p=Math.min(A.count,u.start+u.count);for(let g=f,h=p;g<h;g+=3){let I=A.getX(g),E=A.getX(g+1),b=A.getX(g+2);a=Da(this,r,e,i,c,l,d,I,E,b),a&&(a.faceIndex=Math.floor(g/3),t.push(a))}}else if(o!==void 0)if(Array.isArray(r))for(let f=0,p=m.length;f<p;f++){let g=m[f],h=r[g.materialIndex],I=Math.max(g.start,u.start),E=Math.min(o.count,Math.min(g.start+g.count,u.start+u.count));for(let b=I,C=E;b<C;b+=3){let M=b,v=b+1,w=b+2;a=Da(this,h,e,i,c,l,d,M,v,w),a&&(a.faceIndex=Math.floor(b/3),a.face.materialIndex=g.materialIndex,t.push(a))}}else{let f=Math.max(0,u.start),p=Math.min(o.count,u.start+u.count);for(let g=f,h=p;g<h;g+=3){let I=g,E=g+1,b=g+2;a=Da(this,r,e,i,c,l,d,I,E,b),a&&(a.faceIndex=Math.floor(g/3),t.push(a))}}}};function ol(n,e,t,i,a,s,r,A){let o;if(e.side===Bt?o=i.intersectTriangle(r,s,a,!0,A):o=i.intersectTriangle(a,s,r,e.side===di,A),o===null)return null;_a.copy(A),_a.applyMatrix4(n.matrixWorld);let c=t.ray.origin.distanceTo(_a);return c<t.near||c>t.far?null:{distance:c,point:_a.clone(),object:n}}function Da(n,e,t,i,a,s,r,A,o,c){n.getVertexPosition(A,Ma),n.getVertexPosition(o,Sa),n.getVertexPosition(c,va);let l=ol(n,e,t,i,Ma,Sa,va,Do);if(l){let d=new F;Bi.getBarycoord(Do,Ma,Sa,va,d),a&&(l.uv=Bi.getInterpolatedAttribute(a,A,o,c,d,new ze)),s&&(l.uv1=Bi.getInterpolatedAttribute(s,A,o,c,d,new ze)),r&&(l.normal=Bi.getInterpolatedAttribute(r,A,o,c,d,new F),l.normal.dot(i.direction)>0&&l.normal.multiplyScalar(-1));let m={a:A,b:o,c,normal:new F,materialIndex:0};Bi.getNormal(Ma,Sa,va,m.normal),l.face=m,l.barycoord=d}return l}var En=class n extends bt{constructor(e=1,t=1,i=1,a=1,s=1,r=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:a,heightSegments:s,depthSegments:r};let A=this;a=Math.floor(a),s=Math.floor(s),r=Math.floor(r);let o=[],c=[],l=[],d=[],m=0,u=0;f("z","y","x",-1,-1,i,t,e,r,s,0),f("z","y","x",1,-1,i,t,-e,r,s,1),f("x","z","y",1,1,e,i,t,a,r,2),f("x","z","y",1,-1,e,i,-t,a,r,3),f("x","y","z",1,-1,e,t,i,a,s,4),f("x","y","z",-1,-1,e,t,-i,a,s,5),this.setIndex(o),this.setAttribute("position",new Ye(c,3)),this.setAttribute("normal",new Ye(l,3)),this.setAttribute("uv",new Ye(d,2));function f(p,g,h,I,E,b,C,M,v,w,B){let x=b/v,D=C/w,T=b/2,P=C/2,O=M/2,G=v+1,k=w+1,J=0,H=0,X=new F;for(let ne=0;ne<k;ne++){let he=ne*D-P;for(let ue=0;ue<G;ue++){let Ne=ue*x-T;X[p]=Ne*I,X[g]=he*E,X[h]=O,c.push(X.x,X.y,X.z),X[p]=0,X[g]=0,X[h]=M>0?1:-1,l.push(X.x,X.y,X.z),d.push(ue/v),d.push(1-ne/w),J+=1}}for(let ne=0;ne<w;ne++)for(let he=0;he<v;he++){let ue=m+he+G*ne,Ne=m+he+G*(ne+1),Se=m+(he+1)+G*(ne+1),fe=m+(he+1)+G*ne;o.push(ue,Ne,fe),o.push(Ne,Se,fe),H+=6}A.addGroup(u,H,B),u+=H,m+=J}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}};function Ki(n){let e={};for(let t in n){e[t]={};for(let i in n[t]){let a=n[t][i];a&&(a.isColor||a.isMatrix3||a.isMatrix4||a.isVector2||a.isVector3||a.isVector4||a.isTexture||a.isQuaternion)?a.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=a.clone():Array.isArray(a)?e[t][i]=a.slice():e[t][i]=a}}return e}function Et(n){let e={};for(let t=0;t<n.length;t++){let i=Ki(n[t]);for(let a in i)e[a]=i[a]}return e}function cl(n){let e=[];for(let t=0;t<n.length;t++)e.push(n[t].clone());return e}function RA(n){let e=n.getRenderTarget();return e===null?n.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:qe.workingColorSpace}var Rc={clone:Ki,merge:Et},hl=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,ll=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,jt=class extends ei{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=hl,this.fragmentShader=ll,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Ki(e.uniforms),this.uniformsGroups=cl(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let a in this.uniforms){let r=this.uniforms[a].value;r&&r.isTexture?t.uniforms[a]={type:"t",value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[a]={type:"c",value:r.getHex()}:r&&r.isVector2?t.uniforms[a]={type:"v2",value:r.toArray()}:r&&r.isVector3?t.uniforms[a]={type:"v3",value:r.toArray()}:r&&r.isVector4?t.uniforms[a]={type:"v4",value:r.toArray()}:r&&r.isMatrix3?t.uniforms[a]={type:"m3",value:r.toArray()}:r&&r.isMatrix4?t.uniforms[a]={type:"m4",value:r.toArray()}:t.uniforms[a]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let a in this.extensions)this.extensions[a]===!0&&(i[a]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}},Kn=class extends ut{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new je,this.projectionMatrix=new je,this.projectionMatrixInverse=new je,this.coordinateSystem=zt,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(e,t){super.updateWorldMatrix(e,t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}},yi=new F,Qo=new ze,To=new ze,It=class extends Kn{constructor(e=50,t=1,i=.1,a=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=a,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=pn*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(kn*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return pn*2*Math.atan(Math.tan(kn*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){yi.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(yi.x,yi.y).multiplyScalar(-e/yi.z),yi.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(yi.x,yi.y).multiplyScalar(-e/yi.z)}getViewSize(e,t){return this.getViewBounds(e,Qo,To),t.subVectors(To,Qo)}setViewOffset(e,t,i,a,s,r){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=a,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(kn*.5*this.fov)/this.zoom,i=2*t,a=this.aspect*i,s=-.5*a,r=this.view;if(this.view!==null&&this.view.enabled){let o=r.fullWidth,c=r.fullHeight;s+=r.offsetX*a/o,t-=r.offsetY*i/c,a*=r.width/o,i*=r.height/c}let A=this.filmOffset;A!==0&&(s+=e*A/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+a,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},ln=-90,dn=1,ja=class extends ut{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let a=new It(ln,dn,e,t);a.layers=this.layers,this.add(a);let s=new It(ln,dn,e,t);s.layers=this.layers,this.add(s);let r=new It(ln,dn,e,t);r.layers=this.layers,this.add(r);let A=new It(ln,dn,e,t);A.layers=this.layers,this.add(A);let o=new It(ln,dn,e,t);o.layers=this.layers,this.add(o);let c=new It(ln,dn,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,a,s,r,A,o]=t;for(let c of t)this.remove(c);if(e===zt)i.up.set(0,1,0),i.lookAt(1,0,0),a.up.set(0,1,0),a.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),r.up.set(0,0,1),r.lookAt(0,-1,0),A.up.set(0,1,0),A.lookAt(0,0,1),o.up.set(0,1,0),o.lookAt(0,0,-1);else if(e===Hn)i.up.set(0,-1,0),i.lookAt(-1,0,0),a.up.set(0,-1,0),a.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),r.up.set(0,0,-1),r.lookAt(0,-1,0),A.up.set(0,-1,0),A.lookAt(0,0,1),o.up.set(0,-1,0),o.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:a}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,r,A,o,c,l]=this.children,d=e.getRenderTarget(),m=e.getActiveCubeFace(),u=e.getActiveMipmapLevel(),f=e.xr.enabled;e.xr.enabled=!1;let p=i.texture.generateMipmaps;i.texture.generateMipmaps=!1,e.setRenderTarget(i,0,a),e.render(t,s),e.setRenderTarget(i,1,a),e.render(t,r),e.setRenderTarget(i,2,a),e.render(t,A),e.setRenderTarget(i,3,a),e.render(t,o),e.setRenderTarget(i,4,a),e.render(t,c),i.texture.generateMipmaps=p,e.setRenderTarget(i,5,a),e.render(t,l),e.setRenderTarget(d,m,u),e.xr.enabled=f,i.texture.needsPMREMUpdate=!0}},Jn=class extends Mt{constructor(e=[],t=ji,i,a,s,r,A,o,c,l){super(e,t,i,a,s,r,A,o,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},Wa=class extends $t{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},a=[i,i,i,i,i,i];this.texture=new Jn(a),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},a=new En(5,5,5),s=new jt({name:"CubemapFromEquirect",uniforms:Ki(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:Bt,blending:ui});s.uniforms.tEquirect.value=t;let r=new Pt(a,s),A=t.minFilter;return t.minFilter===Di&&(t.minFilter=Vt),new ja(1,10,this).update(e,r),t.minFilter=A,r.geometry.dispose(),r.material.dispose(),this}clear(e,t=!0,i=!0,a=!0){let s=e.getRenderTarget();for(let r=0;r<6;r++)e.setRenderTarget(this,r),e.clear(t,i,a);e.setRenderTarget(s)}},Oi=class extends ut{constructor(){super(),this.isGroup=!0,this.type="Group"}},dl={type:"move"},Cn=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Oi,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Oi,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new F,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new F),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Oi,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new F,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new F),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let a=null,s=null,r=null,A=this._targetRay,o=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){r=!0;for(let p of e.hand.values()){let g=t.getJointPose(p,i),h=this._getHandJoint(c,p);g!==null&&(h.matrix.fromArray(g.transform.matrix),h.matrix.decompose(h.position,h.rotation,h.scale),h.matrixWorldNeedsUpdate=!0,h.jointRadius=g.radius),h.visible=g!==null}let l=c.joints["index-finger-tip"],d=c.joints["thumb-tip"],m=l.position.distanceTo(d.position),u=.02,f=.005;c.inputState.pinching&&m>u+f?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&m<=u-f&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else o!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,i),s!==null&&(o.matrix.fromArray(s.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,s.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(s.linearVelocity)):o.hasLinearVelocity=!1,s.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(s.angularVelocity)):o.hasAngularVelocity=!1));A!==null&&(a=t.getPose(e.targetRaySpace,i),a===null&&s!==null&&(a=s),a!==null&&(A.matrix.fromArray(a.transform.matrix),A.matrix.decompose(A.position,A.rotation,A.scale),A.matrixWorldNeedsUpdate=!0,a.linearVelocity?(A.hasLinearVelocity=!0,A.linearVelocity.copy(a.linearVelocity)):A.hasLinearVelocity=!1,a.angularVelocity?(A.hasAngularVelocity=!0,A.angularVelocity.copy(a.angularVelocity)):A.hasAngularVelocity=!1,this.dispatchEvent(dl)))}return A!==null&&(A.visible=a!==null),o!==null&&(o.visible=s!==null),c!==null&&(c.visible=r!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new Oi;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},qr=class n{constructor(e,t=25e-5){this.isFogExp2=!0,this.name="",this.color=new Le(e),this.density=t}clone(){return new n(this.color,this.density)}toJSON(){return{type:"FogExp2",name:this.name,color:this.color.getHex(),density:this.density}}};var jr=class extends ut{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new qt,this.environmentIntensity=1,this.environmentRotation=new qt,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}};var Pr=new F,fl=new F,ul=new Ue,Xt=class{constructor(e=new F(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,a){return this.normal.set(e,t,i),this.constant=a,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let a=Pr.subVectors(i,t).cross(fl.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(a,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t){let i=e.delta(Pr),a=this.normal.dot(i);if(a===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let s=-(e.start.dot(this.normal)+this.constant)/a;return s<0||s>1?null:t.copy(e.start).addScaledVector(i,s)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||ul.getNormalMatrix(e),a=this.coplanarPoint(Pr).applyMatrix4(e),s=this.normal.applyMatrix3(i).normalize();return this.constant=-a.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},ki=new vi,gl=new ze(.5,.5),Qa=new F,yn=class{constructor(e=new Xt,t=new Xt,i=new Xt,a=new Xt,s=new Xt,r=new Xt){this.planes=[e,t,i,a,s,r]}set(e,t,i,a,s,r){let A=this.planes;return A[0].copy(e),A[1].copy(t),A[2].copy(i),A[3].copy(a),A[4].copy(s),A[5].copy(r),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=zt,i=!1){let a=this.planes,s=e.elements,r=s[0],A=s[1],o=s[2],c=s[3],l=s[4],d=s[5],m=s[6],u=s[7],f=s[8],p=s[9],g=s[10],h=s[11],I=s[12],E=s[13],b=s[14],C=s[15];if(a[0].setComponents(c-r,u-l,h-f,C-I).normalize(),a[1].setComponents(c+r,u+l,h+f,C+I).normalize(),a[2].setComponents(c+A,u+d,h+p,C+E).normalize(),a[3].setComponents(c-A,u-d,h-p,C-E).normalize(),i)a[4].setComponents(o,m,g,b).normalize(),a[5].setComponents(c-o,u-m,h-g,C-b).normalize();else if(a[4].setComponents(c-o,u-m,h-g,C-b).normalize(),t===zt)a[5].setComponents(c+o,u+m,h+g,C+b).normalize();else if(t===Hn)a[5].setComponents(o,m,g,b).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),ki.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),ki.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(ki)}intersectsSprite(e){ki.center.set(0,0,0);let t=gl.distanceTo(e.center);return ki.radius=.7071067811865476+t,ki.applyMatrix4(e.matrixWorld),this.intersectsSphere(ki)}intersectsSphere(e){let t=this.planes,i=e.center,a=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(i)<a)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let a=t[i];if(Qa.x=a.normal.x>0?e.max.x:e.min.x,Qa.y=a.normal.y>0?e.max.y:e.min.y,Qa.z=a.normal.z>0?e.max.z:e.min.z,a.distanceToPoint(Qa)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}};var Yn=class extends ei{constructor(e){super(),this.isLineBasicMaterial=!0,this.type="LineBasicMaterial",this.color=new Le(16777215),this.map=null,this.linewidth=1,this.linecap="round",this.linejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},Ka=new F,Ja=new F,Ro=new je,Pn=new Vi,Ta=new vi,kr=new F,Fo=new F,Ya=class extends ut{constructor(e=new bt,t=new Yn){super(),this.isLine=!0,this.type="Line",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[0];for(let a=1,s=t.count;a<s;a++)Ka.fromBufferAttribute(t,a-1),Ja.fromBufferAttribute(t,a),i[a]=i[a-1],i[a]+=Ka.distanceTo(Ja);e.setAttribute("lineDistance",new Ye(i,1))}else console.warn("THREE.Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}raycast(e,t){let i=this.geometry,a=this.matrixWorld,s=e.params.Line.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Ta.copy(i.boundingSphere),Ta.applyMatrix4(a),Ta.radius+=s,e.ray.intersectsSphere(Ta)===!1)return;Ro.copy(a).invert(),Pn.copy(e.ray).applyMatrix4(Ro);let A=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=A*A,c=this.isLineSegments?2:1,l=i.index,m=i.attributes.position;if(l!==null){let u=Math.max(0,r.start),f=Math.min(l.count,r.start+r.count);for(let p=u,g=f-1;p<g;p+=c){let h=l.getX(p),I=l.getX(p+1),E=Ra(this,e,Pn,o,h,I,p);E&&t.push(E)}if(this.isLineLoop){let p=l.getX(f-1),g=l.getX(u),h=Ra(this,e,Pn,o,p,g,f-1);h&&t.push(h)}}else{let u=Math.max(0,r.start),f=Math.min(m.count,r.start+r.count);for(let p=u,g=f-1;p<g;p+=c){let h=Ra(this,e,Pn,o,p,p+1,p);h&&t.push(h)}if(this.isLineLoop){let p=Ra(this,e,Pn,o,f-1,u,f-1);p&&t.push(p)}}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}};function Ra(n,e,t,i,a,s,r){let A=n.geometry.attributes.position;if(Ka.fromBufferAttribute(A,a),Ja.fromBufferAttribute(A,s),t.distanceSqToSegment(Ka,Ja,kr,Fo)>i)return;kr.applyMatrix4(n.matrixWorld);let c=e.ray.origin.distanceTo(kr);if(!(c<e.near||c>e.far))return{distance:c,point:Fo.clone().applyMatrix4(n.matrixWorld),index:r,face:null,faceIndex:null,barycoord:null,object:n}}var Uo=new F,No=new F,Xa=class extends Ya{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type="LineSegments"}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,i=[];for(let a=0,s=t.count;a<s;a+=2)Uo.fromBufferAttribute(t,a),No.fromBufferAttribute(t,a+1),i[a]=a===0?0:i[a-1],i[a+1]=i[a]+Uo.distanceTo(No);e.setAttribute("lineDistance",new Ye(i,1))}else console.warn("THREE.LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.");return this}};var Za=class extends ei{constructor(e){super(),this.isPointsMaterial=!0,this.type="PointsMaterial",this.color=new Le(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Po=new je,Wr=new Vi,Fa=new vi,Ua=new F,Kr=class extends ut{constructor(e=new bt,t=new Za){super(),this.isPoints=!0,this.type="Points",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}raycast(e,t){let i=this.geometry,a=this.matrixWorld,s=e.params.Points.threshold,r=i.drawRange;if(i.boundingSphere===null&&i.computeBoundingSphere(),Fa.copy(i.boundingSphere),Fa.applyMatrix4(a),Fa.radius+=s,e.ray.intersectsSphere(Fa)===!1)return;Po.copy(a).invert(),Wr.copy(e.ray).applyMatrix4(Po);let A=s/((this.scale.x+this.scale.y+this.scale.z)/3),o=A*A,c=i.index,d=i.attributes.position;if(c!==null){let m=Math.max(0,r.start),u=Math.min(c.count,r.start+r.count);for(let f=m,p=u;f<p;f++){let g=c.getX(f);Ua.fromBufferAttribute(d,g),ko(Ua,g,o,a,e,t,this)}}else{let m=Math.max(0,r.start),u=Math.min(d.count,r.start+r.count);for(let f=m,p=u;f<p;f++)Ua.fromBufferAttribute(d,f),ko(Ua,f,o,a,e,t,this)}}updateMorphTargets(){let t=this.geometry.morphAttributes,i=Object.keys(t);if(i.length>0){let a=t[i[0]];if(a!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let s=0,r=a.length;s<r;s++){let A=a[s].name||String(s);this.morphTargetInfluences.push(0),this.morphTargetDictionary[A]=s}}}}};function ko(n,e,t,i,a,s,r){let A=Wr.distanceSqToPoint(n);if(A<t){let o=new F;Wr.closestPointToPoint(n,o),o.applyMatrix4(i);let c=a.ray.origin.distanceTo(o);if(c<a.near||c>a.far)return;s.push({distance:c,distanceToRay:Math.sqrt(A),point:o,index:e,face:null,faceIndex:null,barycoord:null,object:r})}}var Jr=class extends Mt{constructor(e,t,i,a,s,r,A,o,c,l,d,m){super(null,r,A,o,c,l,a,s,d,m),this.isCompressedTexture=!0,this.image={width:t,height:i},this.mipmaps=e,this.flipY=!1,this.generateMipmaps=!1}};var Xn=class extends Mt{constructor(e,t,i=Qi,a,s,r,A=Nt,o=Nt,c,l=gn,d=1){if(l!==gn&&l!==Sn)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");let m={width:e,height:t,depth:d};super(m,a,s,r,A,o,l,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new In(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},Zn=class extends Mt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}};var Yr=class n extends bt{constructor(e=1,t=32,i=0,a=Math.PI*2){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:a},t=Math.max(3,t);let s=[],r=[],A=[],o=[],c=new F,l=new ze;r.push(0,0,0),A.push(0,0,1),o.push(.5,.5);for(let d=0,m=3;d<=t;d++,m+=3){let u=i+d/t*a;c.x=e*Math.cos(u),c.y=e*Math.sin(u),r.push(c.x,c.y,c.z),A.push(0,0,1),l.x=(r[m]/e+1)/2,l.y=(r[m+1]/e+1)/2,o.push(l.x,l.y)}for(let d=1;d<=t;d++)s.push(d,d+1,0);this.setIndex(s),this.setAttribute("position",new Ye(r,3)),this.setAttribute("normal",new Ye(A,3)),this.setAttribute("uv",new Ye(o,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.segments,e.thetaStart,e.thetaLength)}},$a=class n extends bt{constructor(e=1,t=1,i=1,a=32,s=1,r=!1,A=0,o=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:a,heightSegments:s,openEnded:r,thetaStart:A,thetaLength:o};let c=this;a=Math.floor(a),s=Math.floor(s);let l=[],d=[],m=[],u=[],f=0,p=[],g=i/2,h=0;I(),r===!1&&(e>0&&E(!0),t>0&&E(!1)),this.setIndex(l),this.setAttribute("position",new Ye(d,3)),this.setAttribute("normal",new Ye(m,3)),this.setAttribute("uv",new Ye(u,2));function I(){let b=new F,C=new F,M=0,v=(t-e)/i;for(let w=0;w<=s;w++){let B=[],x=w/s,D=x*(t-e)+e;for(let T=0;T<=a;T++){let P=T/a,O=P*o+A,G=Math.sin(O),k=Math.cos(O);C.x=D*G,C.y=-x*i+g,C.z=D*k,d.push(C.x,C.y,C.z),b.set(G,v,k).normalize(),m.push(b.x,b.y,b.z),u.push(P,1-x),B.push(f++)}p.push(B)}for(let w=0;w<a;w++)for(let B=0;B<s;B++){let x=p[B][w],D=p[B+1][w],T=p[B+1][w+1],P=p[B][w+1];(e>0||B!==0)&&(l.push(x,D,P),M+=3),(t>0||B!==s-1)&&(l.push(D,T,P),M+=3)}c.addGroup(h,M,0),h+=M}function E(b){let C=f,M=new ze,v=new F,w=0,B=b===!0?e:t,x=b===!0?1:-1;for(let T=1;T<=a;T++)d.push(0,g*x,0),m.push(0,x,0),u.push(.5,.5),f++;let D=f;for(let T=0;T<=a;T++){let O=T/a*o+A,G=Math.cos(O),k=Math.sin(O);v.x=B*k,v.y=g*x,v.z=B*G,d.push(v.x,v.y,v.z),m.push(0,x,0),M.x=G*.5+.5,M.y=k*.5*x+.5,u.push(M.x,M.y),f++}for(let T=0;T<a;T++){let P=C+T,O=D+T;b===!0?l.push(O,O+1,P):l.push(O+1,O,P),w+=3}c.addGroup(h,w,b===!0?1:2),h+=w}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Xr=class n extends $a{constructor(e=1,t=1,i=32,a=1,s=!1,r=0,A=Math.PI*2){super(0,e,t,i,a,s,r,A),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:a,openEnded:s,thetaStart:r,thetaLength:A}}static fromJSON(e){return new n(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},$n=class n extends bt{constructor(e=[],t=[],i=1,a=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:a};let s=[],r=[];A(a),c(i),l(),this.setAttribute("position",new Ye(s,3)),this.setAttribute("normal",new Ye(s.slice(),3)),this.setAttribute("uv",new Ye(r,2)),a===0?this.computeVertexNormals():this.normalizeNormals();function A(I){let E=new F,b=new F,C=new F;for(let M=0;M<t.length;M+=3)u(t[M+0],E),u(t[M+1],b),u(t[M+2],C),o(E,b,C,I)}function o(I,E,b,C){let M=C+1,v=[];for(let w=0;w<=M;w++){v[w]=[];let B=I.clone().lerp(b,w/M),x=E.clone().lerp(b,w/M),D=M-w;for(let T=0;T<=D;T++)T===0&&w===M?v[w][T]=B:v[w][T]=B.clone().lerp(x,T/D)}for(let w=0;w<M;w++)for(let B=0;B<2*(M-w)-1;B++){let x=Math.floor(B/2);B%2===0?(m(v[w][x+1]),m(v[w+1][x]),m(v[w][x])):(m(v[w][x+1]),m(v[w+1][x+1]),m(v[w+1][x]))}}function c(I){let E=new F;for(let b=0;b<s.length;b+=3)E.x=s[b+0],E.y=s[b+1],E.z=s[b+2],E.normalize().multiplyScalar(I),s[b+0]=E.x,s[b+1]=E.y,s[b+2]=E.z}function l(){let I=new F;for(let E=0;E<s.length;E+=3){I.x=s[E+0],I.y=s[E+1],I.z=s[E+2];let b=g(I)/2/Math.PI+.5,C=h(I)/Math.PI+.5;r.push(b,1-C)}f(),d()}function d(){for(let I=0;I<r.length;I+=6){let E=r[I+0],b=r[I+2],C=r[I+4],M=Math.max(E,b,C),v=Math.min(E,b,C);M>.9&&v<.1&&(E<.2&&(r[I+0]+=1),b<.2&&(r[I+2]+=1),C<.2&&(r[I+4]+=1))}}function m(I){s.push(I.x,I.y,I.z)}function u(I,E){let b=I*3;E.x=e[b+0],E.y=e[b+1],E.z=e[b+2]}function f(){let I=new F,E=new F,b=new F,C=new F,M=new ze,v=new ze,w=new ze;for(let B=0,x=0;B<s.length;B+=9,x+=6){I.set(s[B+0],s[B+1],s[B+2]),E.set(s[B+3],s[B+4],s[B+5]),b.set(s[B+6],s[B+7],s[B+8]),M.set(r[x+0],r[x+1]),v.set(r[x+2],r[x+3]),w.set(r[x+4],r[x+5]),C.copy(I).add(E).add(b).divideScalar(3);let D=g(C);p(M,x+0,I,D),p(v,x+2,E,D),p(w,x+4,b,D)}}function p(I,E,b,C){C<0&&I.x===1&&(r[E]=I.x-1),b.x===0&&b.z===0&&(r[E]=C/2/Math.PI+.5)}function g(I){return Math.atan2(I.z,-I.x)}function h(I){return Math.atan2(-I.y,Math.sqrt(I.x*I.x+I.z*I.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.vertices,e.indices,e.radius,e.details)}};var Zr=class n extends $n{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2,a=[-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],s=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];super(a,s,e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}};var $r=class n extends $n{constructor(e=1,t=0){let i=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],a=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(i,a,e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new n(e.radius,e.detail)}},ea=class n extends bt{constructor(e=1,t=1,i=1,a=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:a};let s=e/2,r=t/2,A=Math.floor(i),o=Math.floor(a),c=A+1,l=o+1,d=e/A,m=t/o,u=[],f=[],p=[],g=[];for(let h=0;h<l;h++){let I=h*m-r;for(let E=0;E<c;E++){let b=E*d-s;f.push(b,-I,0),p.push(0,0,1),g.push(E/A),g.push(1-h/o)}}for(let h=0;h<o;h++)for(let I=0;I<A;I++){let E=I+c*h,b=I+c*(h+1),C=I+1+c*(h+1),M=I+1+c*h;u.push(E,b,M),u.push(b,C,M)}this.setIndex(u),this.setAttribute("position",new Ye(f,3)),this.setAttribute("normal",new Ye(p,3)),this.setAttribute("uv",new Ye(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.width,e.height,e.widthSegments,e.heightSegments)}};var eA=class n extends bt{constructor(e=1,t=32,i=16,a=0,s=Math.PI*2,r=0,A=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:a,phiLength:s,thetaStart:r,thetaLength:A},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let o=Math.min(r+A,Math.PI),c=0,l=[],d=new F,m=new F,u=[],f=[],p=[],g=[];for(let h=0;h<=i;h++){let I=[],E=h/i,b=0;h===0&&r===0?b=.5/t:h===i&&o===Math.PI&&(b=-.5/t);for(let C=0;C<=t;C++){let M=C/t;d.x=-e*Math.cos(a+M*s)*Math.sin(r+E*A),d.y=e*Math.cos(r+E*A),d.z=e*Math.sin(a+M*s)*Math.sin(r+E*A),f.push(d.x,d.y,d.z),m.copy(d).normalize(),p.push(m.x,m.y,m.z),g.push(M+b,1-E),I.push(c++)}l.push(I)}for(let h=0;h<i;h++)for(let I=0;I<t;I++){let E=l[h][I+1],b=l[h][I],C=l[h+1][I],M=l[h+1][I+1];(h!==0||r>0)&&u.push(E,b,M),(h!==i-1||o<Math.PI)&&u.push(b,C,M)}this.setIndex(u),this.setAttribute("position",new Ye(f,3)),this.setAttribute("normal",new Ye(p,3)),this.setAttribute("uv",new Ye(g,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}};var tA=class n extends bt{constructor(e=1,t=.4,i=12,a=48,s=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:a,arc:s},i=Math.floor(i),a=Math.floor(a);let r=[],A=[],o=[],c=[],l=new F,d=new F,m=new F;for(let u=0;u<=i;u++)for(let f=0;f<=a;f++){let p=f/a*s,g=u/i*Math.PI*2;d.x=(e+t*Math.cos(g))*Math.cos(p),d.y=(e+t*Math.cos(g))*Math.sin(p),d.z=t*Math.sin(g),A.push(d.x,d.y,d.z),l.x=e*Math.cos(p),l.y=e*Math.sin(p),m.subVectors(d,l).normalize(),o.push(m.x,m.y,m.z),c.push(f/a),c.push(u/i)}for(let u=1;u<=i;u++)for(let f=1;f<=a;f++){let p=(a+1)*u+f-1,g=(a+1)*(u-1)+f-1,h=(a+1)*(u-1)+f,I=(a+1)*u+f;r.push(p,g,I),r.push(g,h,I)}this.setIndex(r),this.setAttribute("position",new Ye(A,3)),this.setAttribute("normal",new Ye(o,3)),this.setAttribute("uv",new Ye(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new n(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}};var iA=class extends ei{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type="MeshStandardMaterial",this.defines={STANDARD:""},this.color=new Le(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Le(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=wA,this.normalScale=new ze(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new qt,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:""},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}};var es=class extends ei{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=Ec,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},ts=class extends ei{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function Na(n,e){return!n||n.constructor===e?n:typeof e.BYTES_PER_ELEMENT=="number"?new e(n):Array.prototype.slice.call(n)}function pl(n){return ArrayBuffer.isView(n)&&!(n instanceof DataView)}var qi=class{constructor(e,t,i,a){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=a!==void 0?a:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,a=t[i],s=t[i-1];i:{e:{let r;t:{n:if(!(e<a)){for(let A=i+2;;){if(a===void 0){if(e<s)break n;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===A)break;if(s=a,a=t[++i],e<a)break e}r=t.length;break t}if(!(e>=s)){let A=t[1];e<A&&(i=2,s=A);for(let o=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===o)break;if(a=s,s=t[--i-1],e>=s)break e}r=i,i=0;break t}break i}for(;i<r;){let A=i+r>>>1;e<t[A]?r=A:i=A+1}if(a=t[i],s=t[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(a===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,a)}return this.interpolate_(i,s,e,a)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,a=this.valueSize,s=e*a;for(let r=0;r!==a;++r)t[r]=i[s+r];return t}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},is=class extends qi{constructor(e,t,i,a){super(e,t,i,a),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:Or,endingEnd:Or}}intervalChanged_(e,t,i){let a=this.parameterPositions,s=e-2,r=e+1,A=a[s],o=a[r];if(A===void 0)switch(this.getSettings_().endingStart){case Gr:s=e,A=2*t-i;break;case Hr:s=a.length-2,A=t+a[s]-a[s+1];break;default:s=e,A=i}if(o===void 0)switch(this.getSettings_().endingEnd){case Gr:r=e,o=2*i-t;break;case Hr:r=1,o=i+a[1]-a[0];break;default:r=e-1,o=t}let c=(i-t)*.5,l=this.valueSize;this._weightPrev=c/(t-A),this._weightNext=c/(o-i),this._offsetPrev=s*l,this._offsetNext=r*l}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=e*A,c=o-A,l=this._offsetPrev,d=this._offsetNext,m=this._weightPrev,u=this._weightNext,f=(i-t)/(a-t),p=f*f,g=p*f,h=-m*g+2*m*p-m*f,I=(1+m)*g+(-1.5-2*m)*p+(-.5+m)*f+1,E=(-1-u)*g+(1.5+u)*p+.5*f,b=u*g-u*p;for(let C=0;C!==A;++C)s[C]=h*r[l+C]+I*r[c+C]+E*r[o+C]+b*r[d+C];return s}},ns=class extends qi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=e*A,c=o-A,l=(i-t)/(a-t),d=1-l;for(let m=0;m!==A;++m)s[m]=r[c+m]*d+r[o+m]*l;return s}},as=class extends qi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e){return this.copySampleValue_(e-1)}},Tt=class{constructor(e,t,i,a){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=Na(t,this.TimeBufferType),this.values=Na(i,this.ValueBufferType),this.setInterpolation(a||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:Na(e.times,Array),values:Na(e.values,Array)};let a=e.getInterpolation();a!==e.DefaultInterpolation&&(i.interpolation=a)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new as(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new ns(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new is(this.times,this.values,this.getValueSize(),e)}setInterpolation(e){let t;switch(e){case On:t=this.InterpolantFactoryMethodDiscrete;break;case Ha:t=this.InterpolantFactoryMethodLinear;break;case Pa:t=this.InterpolantFactoryMethodSmooth;break}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return On;case this.InterpolantFactoryMethodLinear:return Ha;case this.InterpolantFactoryMethodSmooth:return Pa}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,a=t.length;i!==a;++i)t[i]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,a=t.length;i!==a;++i)t[i]*=e}return this}trim(e,t){let i=this.times,a=i.length,s=0,r=a-1;for(;s!==a&&i[s]<e;)++s;for(;r!==-1&&i[r]>t;)--r;if(++r,s!==0||r!==a){s>=r&&(r=Math.max(r,1),s=r-1);let A=this.getValueSize();this.times=i.slice(s,r),this.values=this.values.slice(s*A,r*A)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,a=this.values,s=i.length;s===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),e=!1);let r=null;for(let A=0;A!==s;A++){let o=i[A];if(typeof o=="number"&&isNaN(o)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,A,o),e=!1;break}if(r!==null&&r>o){console.error("THREE.KeyframeTrack: Out of order keys.",this,A,o,r),e=!1;break}r=o}if(a!==void 0&&pl(a))for(let A=0,o=a.length;A!==o;++A){let c=a[A];if(isNaN(c)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,A,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),a=this.getInterpolation()===Pa,s=e.length-1,r=1;for(let A=1;A<s;++A){let o=!1,c=e[A],l=e[A+1];if(c!==l&&(A!==1||c!==e[0]))if(a)o=!0;else{let d=A*i,m=d-i,u=d+i;for(let f=0;f!==i;++f){let p=t[d+f];if(p!==t[m+f]||p!==t[u+f]){o=!0;break}}}if(o){if(A!==r){e[r]=e[A];let d=A*i,m=r*i;for(let u=0;u!==i;++u)t[m+u]=t[d+u]}++r}}if(s>0){e[r]=e[s];for(let A=s*i,o=r*i,c=0;c!==i;++c)t[o+c]=t[A+c];++r}return r!==e.length?(this.times=e.slice(0,r),this.values=t.slice(0,r*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=this.constructor,a=new i(this.name,e,t);return a.createInterpolant=this.createInterpolant,a}};Tt.prototype.ValueTypeName="";Tt.prototype.TimeBufferType=Float32Array;Tt.prototype.ValueBufferType=Float32Array;Tt.prototype.DefaultInterpolation=Ha;var wi=class extends Tt{constructor(e,t,i){super(e,t,i)}};wi.prototype.ValueTypeName="bool";wi.prototype.ValueBufferType=Array;wi.prototype.DefaultInterpolation=On;wi.prototype.InterpolantFactoryMethodLinear=void 0;wi.prototype.InterpolantFactoryMethodSmooth=void 0;var ss=class extends Tt{constructor(e,t,i,a){super(e,t,i,a)}};ss.prototype.ValueTypeName="color";var rs=class extends Tt{constructor(e,t,i,a){super(e,t,i,a)}};rs.prototype.ValueTypeName="number";var As=class extends qi{constructor(e,t,i,a){super(e,t,i,a)}interpolate_(e,t,i,a){let s=this.resultBuffer,r=this.sampleValues,A=this.valueSize,o=(i-t)/(a-t),c=e*A;for(let l=c+A;c!==l;c+=4)fi.slerpFlat(s,0,r,c-A,r,c,o);return s}},ta=class extends Tt{constructor(e,t,i,a){super(e,t,i,a)}InterpolantFactoryMethodLinear(e){return new As(this.times,this.values,this.getValueSize(),e)}};ta.prototype.ValueTypeName="quaternion";ta.prototype.InterpolantFactoryMethodSmooth=void 0;var _i=class extends Tt{constructor(e,t,i){super(e,t,i)}};_i.prototype.ValueTypeName="string";_i.prototype.ValueBufferType=Array;_i.prototype.DefaultInterpolation=On;_i.prototype.InterpolantFactoryMethodLinear=void 0;_i.prototype.InterpolantFactoryMethodSmooth=void 0;var os=class extends Tt{constructor(e,t,i,a){super(e,t,i,a)}};os.prototype.ValueTypeName="vector";var cs=class{constructor(e,t,i){let a=this,s=!1,r=0,A=0,o,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this.abortController=new AbortController,this.itemStart=function(l){A++,s===!1&&a.onStart!==void 0&&a.onStart(l,r,A),s=!0},this.itemEnd=function(l){r++,a.onProgress!==void 0&&a.onProgress(l,r,A),r===A&&(s=!1,a.onLoad!==void 0&&a.onLoad())},this.itemError=function(l){a.onError!==void 0&&a.onError(l)},this.resolveURL=function(l){return o?o(l):l},this.setURLModifier=function(l){return o=l,this},this.addHandler=function(l,d){return c.push(l,d),this},this.removeHandler=function(l){let d=c.indexOf(l);return d!==-1&&c.splice(d,2),this},this.getHandler=function(l){for(let d=0,m=c.length;d<m;d+=2){let u=c[d],f=c[d+1];if(u.global&&(u.lastIndex=0),u.test(l))return f}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},Fc=new cs,hs=class{constructor(e){this.manager=e!==void 0?e:Fc,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(e,t){let i=this;return new Promise(function(a,s){i.load(e,a,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};hs.DEFAULT_MATERIAL_NAME="__DEFAULT";var ia=class extends ut{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Le(e),this.intensity=t}dispose(){}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,this.groundColor!==void 0&&(t.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(t.object.distance=this.distance),this.angle!==void 0&&(t.object.angle=this.angle),this.decay!==void 0&&(t.object.decay=this.decay),this.penumbra!==void 0&&(t.object.penumbra=this.penumbra),this.shadow!==void 0&&(t.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(t.object.target=this.target.uuid),t}},nA=class extends ia{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(ut.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Le(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}},Lr=new je,Lo=new F,Oo=new F,aA=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ze(512,512),this.mapType=Wt,this.map=null,this.mapPass=null,this.matrix=new je,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new yn,this._frameExtents=new ze(1,1),this._viewportCount=1,this._viewports=[new rt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,i=this.matrix;Lo.setFromMatrixPosition(e.matrixWorld),t.position.copy(Lo),Oo.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Oo),t.updateMatrixWorld(),Lr.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(Lr,t.coordinateSystem,t.reversedDepth),t.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(Lr)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}};var na=class extends Kn{constructor(e=-1,t=1,i=1,a=-1,s=.1,r=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=a,this.near=s,this.far=r,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,a,s,r){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=a,this.view.width=s,this.view.height=r,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,a=(this.top+this.bottom)/2,s=i-e,r=i+e,A=a+t,o=a-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,l=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,r=s+c*this.view.width,A-=l*this.view.offsetY,o=A-l*this.view.height}this.projectionMatrix.makeOrthographic(s,r,A,o,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},sA=class extends aA{constructor(){super(new na(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},rA=class extends ia{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(ut.DEFAULT_UP),this.updateMatrix(),this.target=new ut,this.shadow=new sA}dispose(){this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}};var ls=class extends It{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var FA="\\[\\]\\.:\\/",ml=new RegExp("["+FA+"]","g"),UA="[^"+FA+"]",Il="[^"+FA.replace("\\.","")+"]",bl=/((?:WC+[\/:])*)/.source.replace("WC",UA),El=/(WCOD+)?/.source.replace("WCOD",Il),Cl=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",UA),yl=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",UA),Bl=new RegExp("^"+bl+El+Cl+yl+"$"),xl=["material","materials","bones","map"],AA=class{constructor(e,t,i){let a=i||tt.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,a)}getValue(e,t){this.bind();let i=this._targetGroup.nCachedObjects_,a=this._bindings[i];a!==void 0&&a.getValue(e,t)}setValue(e,t){let i=this._bindings;for(let a=this._targetGroup.nCachedObjects_,s=i.length;a!==s;++a)i[a].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,i=e.length;t!==i;++t)e[t].unbind()}},tt=class n{constructor(e,t,i){this.path=t,this.parsedPath=i||n.parseTrackName(t),this.node=n.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new n.Composite(e,t,i):new n(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(ml,"")}static parseTrackName(e){let t=Bl.exec(e);if(t===null)throw new Error("PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},a=i.nodeName&&i.nodeName.lastIndexOf(".");if(a!==void 0&&a!==-1){let s=i.nodeName.substring(a+1);xl.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,a),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(s){for(let r=0;r<s.length;r++){let A=s[r];if(A.name===t||A.uuid===t)return A;let o=i(A.children);if(o)return o}return null},a=i(e.children);if(a)return a}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)e[t++]=i[a]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let a=0,s=i.length;a!==s;++a)i[a]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,a=t.propertyName,s=t.propertyIndex;if(e||(e=n.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let c=t.objectIndex;switch(i){case"materials":if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}e=e.material.materials;break;case"bones":if(!e.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}e=e.skeleton.bones;for(let l=0;l<e.length;l++)if(e[l].name===c){c=l;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!e.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}e=e.material.map;break;default:if(e[i]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}e=e[i]}if(c!==void 0){if(e[c]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);return}e=e[c]}}let r=e[a];if(r===void 0){let c=t.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+c+"."+a+" but it wasn't found.",e);return}let A=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?A=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(A=this.Versioning.MatrixWorldNeedsUpdate);let o=this.BindingType.Direct;if(s!==void 0){if(a==="morphTargetInfluences"){if(!e.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!e.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}o=this.BindingType.ArrayElement,this.resolvedProperty=r,this.propertyIndex=s}else r.fromArray!==void 0&&r.toArray!==void 0?(o=this.BindingType.HasFromToArray,this.resolvedProperty=r):Array.isArray(r)?(o=this.BindingType.EntireArray,this.resolvedProperty=r):this.propertyName=a;this.getValue=this.GetterByBindingType[o],this.setValue=this.SetterByBindingTypeAndVersioning[o][A]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};tt.Composite=AA;tt.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};tt.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};tt.prototype.GetterByBindingType=[tt.prototype._getValue_direct,tt.prototype._getValue_array,tt.prototype._getValue_arrayElement,tt.prototype._getValue_toArray];tt.prototype.SetterByBindingTypeAndVersioning=[[tt.prototype._setValue_direct,tt.prototype._setValue_direct_setNeedsUpdate,tt.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[tt.prototype._setValue_array,tt.prototype._setValue_array_setNeedsUpdate,tt.prototype._setValue_array_setMatrixWorldNeedsUpdate],[tt.prototype._setValue_arrayElement,tt.prototype._setValue_arrayElement_setNeedsUpdate,tt.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[tt.prototype._setValue_fromArray,tt.prototype._setValue_fromArray_setNeedsUpdate,tt.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Op=new Float32Array(1);var Go=new je,oA=class{constructor(e,t,i=0,a=1/0){this.ray=new Vi(e,t),this.near=i,this.far=a,this.camera=null,this.layers=new bn,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,(t.near+t.far)/(t.near-t.far)).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):console.error("THREE.Raycaster: Unsupported camera type: "+t.type)}setFromXRController(e){return Go.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Go),this}intersectObject(e,t=!0,i=[]){return cA(e,this,i,t),i.sort(Ho),i}intersectObjects(e,t=!0,i=[]){for(let a=0,s=e.length;a<s;a++)cA(e[a],this,i,t);return i.sort(Ho),i}};function Ho(n,e){return n.distance-e.distance}function cA(n,e,t,i){let a=!0;if(n.layers.test(e.layers)&&n.raycast(e,t)===!1&&(a=!1),a===!0&&i===!0){let s=n.children;for(let r=0,A=s.length;r<A;r++)cA(s[r],e,t,!0)}}var hA=class{constructor(e=1,t=0,i=0){this.radius=e,this.phi=t,this.theta=i}set(e,t,i){return this.radius=e,this.phi=t,this.theta=i,this}copy(e){return this.radius=e.radius,this.phi=e.phi,this.theta=e.theta,this}makeSafe(){return this.phi=He(this.phi,1e-6,Math.PI-1e-6),this}setFromVector3(e){return this.setFromCartesianCoords(e.x,e.y,e.z)}setFromCartesianCoords(e,t,i){return this.radius=Math.sqrt(e*e+t*t+i*i),this.radius===0?(this.theta=0,this.phi=0):(this.theta=Math.atan2(e,i),this.phi=Math.acos(He(t/this.radius,-1,1))),this}clone(){return new this.constructor().copy(this)}};var lA=class extends Xa{constructor(e=10,t=10,i=4473924,a=8947848){i=new Le(i),a=new Le(a);let s=t/2,r=e/t,A=e/2,o=[],c=[];for(let m=0,u=0,f=-A;m<=t;m++,f+=r){o.push(-A,0,f,A,0,f),o.push(f,0,-A,f,0,A);let p=m===s?i:a;p.toArray(c,u),u+=3,p.toArray(c,u),u+=3,p.toArray(c,u),u+=3,p.toArray(c,u),u+=3}let l=new bt;l.setAttribute("position",new Ye(o,3)),l.setAttribute("color",new Ye(c,3));let d=new Yn({vertexColors:!0,toneMapped:!1});super(l,d),this.type="GridHelper"}dispose(){this.geometry.dispose(),this.material.dispose()}};var dA=class extends Zt{constructor(e,t=null){super(),this.object=e,this.domElement=t,this.enabled=!0,this.state=-1,this.keys={},this.mouseButtons={LEFT:null,MIDDLE:null,RIGHT:null},this.touches={ONE:null,TWO:null}}connect(e){if(e===void 0){console.warn("THREE.Controls: connect() now requires an element.");return}this.domElement!==null&&this.disconnect(),this.domElement=e}disconnect(){}dispose(){}update(){}};function NA(n,e,t,i){let a=Ml(i);switch(t){case xA:return n*e;case SA:return n*e/a.components*a.byteLength;case Ms:return n*e/a.components*a.byteLength;case vA:return n*e*2/a.components*a.byteLength;case Ss:return n*e*2/a.components*a.byteLength;case MA:return n*e*3/a.components*a.byteLength;case kt:return n*e*4/a.components*a.byteLength;case vs:return n*e*4/a.components*a.byteLength;case ra:case Aa:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case oa:case ca:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case _s:case Qs:return Math.max(n,16)*Math.max(e,8)/4;case ws:case Ds:return Math.max(n,8)*Math.max(e,8)/2;case Ts:case Rs:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*8;case Fs:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Us:return Math.floor((n+3)/4)*Math.floor((e+3)/4)*16;case Ns:return Math.floor((n+4)/5)*Math.floor((e+3)/4)*16;case Ps:return Math.floor((n+4)/5)*Math.floor((e+4)/5)*16;case ks:return Math.floor((n+5)/6)*Math.floor((e+4)/5)*16;case Ls:return Math.floor((n+5)/6)*Math.floor((e+5)/6)*16;case Os:return Math.floor((n+7)/8)*Math.floor((e+4)/5)*16;case Gs:return Math.floor((n+7)/8)*Math.floor((e+5)/6)*16;case Hs:return Math.floor((n+7)/8)*Math.floor((e+7)/8)*16;case zs:return Math.floor((n+9)/10)*Math.floor((e+4)/5)*16;case Vs:return Math.floor((n+9)/10)*Math.floor((e+5)/6)*16;case qs:return Math.floor((n+9)/10)*Math.floor((e+7)/8)*16;case js:return Math.floor((n+9)/10)*Math.floor((e+9)/10)*16;case Ws:return Math.floor((n+11)/12)*Math.floor((e+9)/10)*16;case Ks:return Math.floor((n+11)/12)*Math.floor((e+11)/12)*16;case Js:case Ys:case Xs:return Math.ceil(n/4)*Math.ceil(e/4)*16;case Zs:case $s:return Math.ceil(n/4)*Math.ceil(e/4)*8;case er:case tr:return Math.ceil(n/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}function Ml(n){switch(n){case Wt:case EA:return{byteLength:1,components:1};case Bn:case CA:case xn:return{byteLength:2,components:1};case Bs:case xs:return{byteLength:2,components:4};case Qi:case ys:case ni:return{byteLength:4,components:1};case yA:case BA:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${n}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");function sh(){let n=null,e=!1,t=null,i=null;function a(s,r){t(s,r),i=n.requestAnimationFrame(a)}return{start:function(){e!==!0&&t!==null&&(i=n.requestAnimationFrame(a),e=!0)},stop:function(){n.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){n=s}}}function vl(n){let e=new WeakMap;function t(A,o){let c=A.array,l=A.usage,d=c.byteLength,m=n.createBuffer();n.bindBuffer(o,m),n.bufferData(o,c,l),A.onUploadCallback();let u;if(c instanceof Float32Array)u=n.FLOAT;else if(typeof Float16Array<"u"&&c instanceof Float16Array)u=n.HALF_FLOAT;else if(c instanceof Uint16Array)A.isFloat16BufferAttribute?u=n.HALF_FLOAT:u=n.UNSIGNED_SHORT;else if(c instanceof Int16Array)u=n.SHORT;else if(c instanceof Uint32Array)u=n.UNSIGNED_INT;else if(c instanceof Int32Array)u=n.INT;else if(c instanceof Int8Array)u=n.BYTE;else if(c instanceof Uint8Array)u=n.UNSIGNED_BYTE;else if(c instanceof Uint8ClampedArray)u=n.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+c);return{buffer:m,type:u,bytesPerElement:c.BYTES_PER_ELEMENT,version:A.version,size:d}}function i(A,o,c){let l=o.array,d=o.updateRanges;if(n.bindBuffer(c,A),d.length===0)n.bufferSubData(c,0,l);else{d.sort((u,f)=>u.start-f.start);let m=0;for(let u=1;u<d.length;u++){let f=d[m],p=d[u];p.start<=f.start+f.count+1?f.count=Math.max(f.count,p.start+p.count-f.start):(++m,d[m]=p)}d.length=m+1;for(let u=0,f=d.length;u<f;u++){let p=d[u];n.bufferSubData(c,p.start*l.BYTES_PER_ELEMENT,l,p.start,p.count)}o.clearUpdateRanges()}o.onUploadCallback()}function a(A){return A.isInterleavedBufferAttribute&&(A=A.data),e.get(A)}function s(A){A.isInterleavedBufferAttribute&&(A=A.data);let o=e.get(A);o&&(n.deleteBuffer(o.buffer),e.delete(A))}function r(A,o){if(A.isInterleavedBufferAttribute&&(A=A.data),A.isGLBufferAttribute){let l=e.get(A);(!l||l.version<A.version)&&e.set(A,{buffer:A.buffer,type:A.type,bytesPerElement:A.elementSize,version:A.version});return}let c=e.get(A);if(c===void 0)e.set(A,t(A,o));else if(c.version<A.version){if(c.size!==A.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");i(c.buffer,A,o),c.version=A.version}}return{get:a,remove:s,update:r}}var wl=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,_l=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,Dl=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,Ql=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,Tl=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,Rl=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,Fl=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,Ul=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,Nl=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,Pl=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,kl=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,Ll=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,Ol=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,Gl=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,Hl=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,zl=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,Vl=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,ql=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,jl=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Wl=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Kl=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,Jl=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,Yl=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,Xl=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,Zl=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,$l=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,ed=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,td=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,id=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,nd=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,ad="gl_FragColor = linearToOutputTexel( gl_FragColor );",sd=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,rd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,Ad=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,od=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,cd=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,hd=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,ld=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,dd=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fd=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,ud=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gd=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,pd=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,md=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Id=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,bd=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,Ed=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,Cd=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,yd=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,Bd=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,xd=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,Md=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,Sd=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,vd=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,wd=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,_d=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,Dd=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,Qd=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Td=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,Rd=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,Fd=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,Ud=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,Nd=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,Pd=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,kd=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,Ld=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,Od=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,Gd=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,Hd=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,zd=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,Vd=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,qd=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,jd=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,Wd=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Kd=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,Jd=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,Yd=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,Xd=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,Zd=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,$d=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,ef=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,tf=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,nf=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,af=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,sf=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,rf=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,Af=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,of=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,cf=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,hf=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow( sampler2D shadow, vec2 uv, float compare ) {
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSED_DEPTH_BUFFER
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare, distribution.x );
		#endif
		if ( hard_shadow != 1.0 ) {
			float distance = compare - distribution.x;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,lf=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,df=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,ff=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,uf=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,gf=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,pf=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,mf=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,If=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,bf=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,Ef=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,Cf=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,yf=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,Bf=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,xf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Mf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,Sf=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,vf=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,wf=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,_f=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Df=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Qf=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Tf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,Rf=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Ff=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,Uf=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,Nf=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,Pf=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,kf=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Lf=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Of=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Gf=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Hf=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,zf=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Vf=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,qf=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,jf=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Wf=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Kf=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Jf=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Yf=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Xf=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Zf=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,$f=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,eu=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,tu=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,iu=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,nu=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,au=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,su=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,ru=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Au=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Oe={alphahash_fragment:wl,alphahash_pars_fragment:_l,alphamap_fragment:Dl,alphamap_pars_fragment:Ql,alphatest_fragment:Tl,alphatest_pars_fragment:Rl,aomap_fragment:Fl,aomap_pars_fragment:Ul,batching_pars_vertex:Nl,batching_vertex:Pl,begin_vertex:kl,beginnormal_vertex:Ll,bsdfs:Ol,iridescence_fragment:Gl,bumpmap_pars_fragment:Hl,clipping_planes_fragment:zl,clipping_planes_pars_fragment:Vl,clipping_planes_pars_vertex:ql,clipping_planes_vertex:jl,color_fragment:Wl,color_pars_fragment:Kl,color_pars_vertex:Jl,color_vertex:Yl,common:Xl,cube_uv_reflection_fragment:Zl,defaultnormal_vertex:$l,displacementmap_pars_vertex:ed,displacementmap_vertex:td,emissivemap_fragment:id,emissivemap_pars_fragment:nd,colorspace_fragment:ad,colorspace_pars_fragment:sd,envmap_fragment:rd,envmap_common_pars_fragment:Ad,envmap_pars_fragment:od,envmap_pars_vertex:cd,envmap_physical_pars_fragment:Ed,envmap_vertex:hd,fog_vertex:ld,fog_pars_vertex:dd,fog_fragment:fd,fog_pars_fragment:ud,gradientmap_pars_fragment:gd,lightmap_pars_fragment:pd,lights_lambert_fragment:md,lights_lambert_pars_fragment:Id,lights_pars_begin:bd,lights_toon_fragment:Cd,lights_toon_pars_fragment:yd,lights_phong_fragment:Bd,lights_phong_pars_fragment:xd,lights_physical_fragment:Md,lights_physical_pars_fragment:Sd,lights_fragment_begin:vd,lights_fragment_maps:wd,lights_fragment_end:_d,logdepthbuf_fragment:Dd,logdepthbuf_pars_fragment:Qd,logdepthbuf_pars_vertex:Td,logdepthbuf_vertex:Rd,map_fragment:Fd,map_pars_fragment:Ud,map_particle_fragment:Nd,map_particle_pars_fragment:Pd,metalnessmap_fragment:kd,metalnessmap_pars_fragment:Ld,morphinstance_vertex:Od,morphcolor_vertex:Gd,morphnormal_vertex:Hd,morphtarget_pars_vertex:zd,morphtarget_vertex:Vd,normal_fragment_begin:qd,normal_fragment_maps:jd,normal_pars_fragment:Wd,normal_pars_vertex:Kd,normal_vertex:Jd,normalmap_pars_fragment:Yd,clearcoat_normal_fragment_begin:Xd,clearcoat_normal_fragment_maps:Zd,clearcoat_pars_fragment:$d,iridescence_pars_fragment:ef,opaque_fragment:tf,packing:nf,premultiplied_alpha_fragment:af,project_vertex:sf,dithering_fragment:rf,dithering_pars_fragment:Af,roughnessmap_fragment:of,roughnessmap_pars_fragment:cf,shadowmap_pars_fragment:hf,shadowmap_pars_vertex:lf,shadowmap_vertex:df,shadowmask_pars_fragment:ff,skinbase_vertex:uf,skinning_pars_vertex:gf,skinning_vertex:pf,skinnormal_vertex:mf,specularmap_fragment:If,specularmap_pars_fragment:bf,tonemapping_fragment:Ef,tonemapping_pars_fragment:Cf,transmission_fragment:yf,transmission_pars_fragment:Bf,uv_pars_fragment:xf,uv_pars_vertex:Mf,uv_vertex:Sf,worldpos_vertex:vf,background_vert:wf,background_frag:_f,backgroundCube_vert:Df,backgroundCube_frag:Qf,cube_vert:Tf,cube_frag:Rf,depth_vert:Ff,depth_frag:Uf,distanceRGBA_vert:Nf,distanceRGBA_frag:Pf,equirect_vert:kf,equirect_frag:Lf,linedashed_vert:Of,linedashed_frag:Gf,meshbasic_vert:Hf,meshbasic_frag:zf,meshlambert_vert:Vf,meshlambert_frag:qf,meshmatcap_vert:jf,meshmatcap_frag:Wf,meshnormal_vert:Kf,meshnormal_frag:Jf,meshphong_vert:Yf,meshphong_frag:Xf,meshphysical_vert:Zf,meshphysical_frag:$f,meshtoon_vert:eu,meshtoon_frag:tu,points_vert:iu,points_frag:nu,shadow_vert:au,shadow_frag:su,sprite_vert:ru,sprite_frag:Au},re={common:{diffuse:{value:new Le(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ue}},envmap:{envMap:{value:null},envMapRotation:{value:new Ue},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ue}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ue}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ue},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ue},normalScale:{value:new ze(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ue},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ue}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ue}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ue}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Le(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Le(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0},uvTransform:{value:new Ue}},sprite:{diffuse:{value:new Le(16777215)},opacity:{value:1},center:{value:new ze(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}}},ai={basic:{uniforms:Et([re.common,re.specularmap,re.envmap,re.aomap,re.lightmap,re.fog]),vertexShader:Oe.meshbasic_vert,fragmentShader:Oe.meshbasic_frag},lambert:{uniforms:Et([re.common,re.specularmap,re.envmap,re.aomap,re.lightmap,re.emissivemap,re.bumpmap,re.normalmap,re.displacementmap,re.fog,re.lights,{emissive:{value:new Le(0)}}]),vertexShader:Oe.meshlambert_vert,fragmentShader:Oe.meshlambert_frag},phong:{uniforms:Et([re.common,re.specularmap,re.envmap,re.aomap,re.lightmap,re.emissivemap,re.bumpmap,re.normalmap,re.displacementmap,re.fog,re.lights,{emissive:{value:new Le(0)},specular:{value:new Le(1118481)},shininess:{value:30}}]),vertexShader:Oe.meshphong_vert,fragmentShader:Oe.meshphong_frag},standard:{uniforms:Et([re.common,re.envmap,re.aomap,re.lightmap,re.emissivemap,re.bumpmap,re.normalmap,re.displacementmap,re.roughnessmap,re.metalnessmap,re.fog,re.lights,{emissive:{value:new Le(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Oe.meshphysical_vert,fragmentShader:Oe.meshphysical_frag},toon:{uniforms:Et([re.common,re.aomap,re.lightmap,re.emissivemap,re.bumpmap,re.normalmap,re.displacementmap,re.gradientmap,re.fog,re.lights,{emissive:{value:new Le(0)}}]),vertexShader:Oe.meshtoon_vert,fragmentShader:Oe.meshtoon_frag},matcap:{uniforms:Et([re.common,re.bumpmap,re.normalmap,re.displacementmap,re.fog,{matcap:{value:null}}]),vertexShader:Oe.meshmatcap_vert,fragmentShader:Oe.meshmatcap_frag},points:{uniforms:Et([re.points,re.fog]),vertexShader:Oe.points_vert,fragmentShader:Oe.points_frag},dashed:{uniforms:Et([re.common,re.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Oe.linedashed_vert,fragmentShader:Oe.linedashed_frag},depth:{uniforms:Et([re.common,re.displacementmap]),vertexShader:Oe.depth_vert,fragmentShader:Oe.depth_frag},normal:{uniforms:Et([re.common,re.bumpmap,re.normalmap,re.displacementmap,{opacity:{value:1}}]),vertexShader:Oe.meshnormal_vert,fragmentShader:Oe.meshnormal_frag},sprite:{uniforms:Et([re.sprite,re.fog]),vertexShader:Oe.sprite_vert,fragmentShader:Oe.sprite_frag},background:{uniforms:{uvTransform:{value:new Ue},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Oe.background_vert,fragmentShader:Oe.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ue}},vertexShader:Oe.backgroundCube_vert,fragmentShader:Oe.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Oe.cube_vert,fragmentShader:Oe.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Oe.equirect_vert,fragmentShader:Oe.equirect_frag},distanceRGBA:{uniforms:Et([re.common,re.displacementmap,{referencePosition:{value:new F},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Oe.distanceRGBA_vert,fragmentShader:Oe.distanceRGBA_frag},shadow:{uniforms:Et([re.lights,re.fog,{color:{value:new Le(0)},opacity:{value:1}}]),vertexShader:Oe.shadow_vert,fragmentShader:Oe.shadow_frag}};ai.physical={uniforms:Et([ai.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ue},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ue},clearcoatNormalScale:{value:new ze(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ue},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ue},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ue},sheen:{value:0},sheenColor:{value:new Le(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ue},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ue},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ue},transmissionSamplerSize:{value:new ze},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ue},attenuationDistance:{value:0},attenuationColor:{value:new Le(0)},specularColor:{value:new Le(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ue},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ue},anisotropyVector:{value:new ze},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ue}}]),vertexShader:Oe.meshphysical_vert,fragmentShader:Oe.meshphysical_frag};var ir={r:0,b:0,g:0},Ji=new qt,ou=new je;function cu(n,e,t,i,a,s,r){let A=new Le(0),o=s===!0?0:1,c,l,d=null,m=0,u=null;function f(E){let b=E.isScene===!0?E.background:null;return b&&b.isTexture&&(b=(E.backgroundBlurriness>0?t:e).get(b)),b}function p(E){let b=!1,C=f(E);C===null?h(A,o):C&&C.isColor&&(h(C,1),b=!0);let M=n.xr.getEnvironmentBlendMode();M==="additive"?i.buffers.color.setClear(0,0,0,1,r):M==="alpha-blend"&&i.buffers.color.setClear(0,0,0,0,r),(n.autoClear||b)&&(i.buffers.depth.setTest(!0),i.buffers.depth.setMask(!0),i.buffers.color.setMask(!0),n.clear(n.autoClearColor,n.autoClearDepth,n.autoClearStencil))}function g(E,b){let C=f(b);C&&(C.isCubeTexture||C.mapping===aa)?(l===void 0&&(l=new Pt(new En(1,1,1),new jt({name:"BackgroundCubeMaterial",uniforms:Ki(ai.backgroundCube.uniforms),vertexShader:ai.backgroundCube.vertexShader,fragmentShader:ai.backgroundCube.fragmentShader,side:Bt,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),l.geometry.deleteAttribute("uv"),l.onBeforeRender=function(M,v,w){this.matrixWorld.copyPosition(w.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),a.update(l)),Ji.copy(b.backgroundRotation),Ji.x*=-1,Ji.y*=-1,Ji.z*=-1,C.isCubeTexture&&C.isRenderTargetTexture===!1&&(Ji.y*=-1,Ji.z*=-1),l.material.uniforms.envMap.value=C,l.material.uniforms.flipEnvMap.value=C.isCubeTexture&&C.isRenderTargetTexture===!1?-1:1,l.material.uniforms.backgroundBlurriness.value=b.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(ou.makeRotationFromEuler(Ji)),l.material.toneMapped=qe.getTransfer(C.colorSpace)!==Je,(d!==C||m!==C.version||u!==n.toneMapping)&&(l.material.needsUpdate=!0,d=C,m=C.version,u=n.toneMapping),l.layers.enableAll(),E.unshift(l,l.geometry,l.material,0,0,null)):C&&C.isTexture&&(c===void 0&&(c=new Pt(new ea(2,2),new jt({name:"BackgroundMaterial",uniforms:Ki(ai.background.uniforms),vertexShader:ai.background.vertexShader,fragmentShader:ai.background.fragmentShader,side:di,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute("normal"),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),a.update(c)),c.material.uniforms.t2D.value=C,c.material.uniforms.backgroundIntensity.value=b.backgroundIntensity,c.material.toneMapped=qe.getTransfer(C.colorSpace)!==Je,C.matrixAutoUpdate===!0&&C.updateMatrix(),c.material.uniforms.uvTransform.value.copy(C.matrix),(d!==C||m!==C.version||u!==n.toneMapping)&&(c.material.needsUpdate=!0,d=C,m=C.version,u=n.toneMapping),c.layers.enableAll(),E.unshift(c,c.geometry,c.material,0,0,null))}function h(E,b){E.getRGB(ir,RA(n)),i.buffers.color.setClear(ir.r,ir.g,ir.b,b,r)}function I(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return A},setClearColor:function(E,b=1){A.set(E),o=b,h(A,o)},getClearAlpha:function(){return o},setClearAlpha:function(E){o=E,h(A,o)},render:p,addToRenderList:g,dispose:I}}function hu(n,e){let t=n.getParameter(n.MAX_VERTEX_ATTRIBS),i={},a=m(null),s=a,r=!1;function A(x,D,T,P,O){let G=!1,k=d(P,T,D);s!==k&&(s=k,c(s.object)),G=u(x,P,T,O),G&&f(x,P,T,O),O!==null&&e.update(O,n.ELEMENT_ARRAY_BUFFER),(G||r)&&(r=!1,b(x,D,T,P),O!==null&&n.bindBuffer(n.ELEMENT_ARRAY_BUFFER,e.get(O).buffer))}function o(){return n.createVertexArray()}function c(x){return n.bindVertexArray(x)}function l(x){return n.deleteVertexArray(x)}function d(x,D,T){let P=T.wireframe===!0,O=i[x.id];O===void 0&&(O={},i[x.id]=O);let G=O[D.id];G===void 0&&(G={},O[D.id]=G);let k=G[P];return k===void 0&&(k=m(o()),G[P]=k),k}function m(x){let D=[],T=[],P=[];for(let O=0;O<t;O++)D[O]=0,T[O]=0,P[O]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:D,enabledAttributes:T,attributeDivisors:P,object:x,attributes:{},index:null}}function u(x,D,T,P){let O=s.attributes,G=D.attributes,k=0,J=T.getAttributes();for(let H in J)if(J[H].location>=0){let ne=O[H],he=G[H];if(he===void 0&&(H==="instanceMatrix"&&x.instanceMatrix&&(he=x.instanceMatrix),H==="instanceColor"&&x.instanceColor&&(he=x.instanceColor)),ne===void 0||ne.attribute!==he||he&&ne.data!==he.data)return!0;k++}return s.attributesNum!==k||s.index!==P}function f(x,D,T,P){let O={},G=D.attributes,k=0,J=T.getAttributes();for(let H in J)if(J[H].location>=0){let ne=G[H];ne===void 0&&(H==="instanceMatrix"&&x.instanceMatrix&&(ne=x.instanceMatrix),H==="instanceColor"&&x.instanceColor&&(ne=x.instanceColor));let he={};he.attribute=ne,ne&&ne.data&&(he.data=ne.data),O[H]=he,k++}s.attributes=O,s.attributesNum=k,s.index=P}function p(){let x=s.newAttributes;for(let D=0,T=x.length;D<T;D++)x[D]=0}function g(x){h(x,0)}function h(x,D){let T=s.newAttributes,P=s.enabledAttributes,O=s.attributeDivisors;T[x]=1,P[x]===0&&(n.enableVertexAttribArray(x),P[x]=1),O[x]!==D&&(n.vertexAttribDivisor(x,D),O[x]=D)}function I(){let x=s.newAttributes,D=s.enabledAttributes;for(let T=0,P=D.length;T<P;T++)D[T]!==x[T]&&(n.disableVertexAttribArray(T),D[T]=0)}function E(x,D,T,P,O,G,k){k===!0?n.vertexAttribIPointer(x,D,T,O,G):n.vertexAttribPointer(x,D,T,P,O,G)}function b(x,D,T,P){p();let O=P.attributes,G=T.getAttributes(),k=D.defaultAttributeValues;for(let J in G){let H=G[J];if(H.location>=0){let X=O[J];if(X===void 0&&(J==="instanceMatrix"&&x.instanceMatrix&&(X=x.instanceMatrix),J==="instanceColor"&&x.instanceColor&&(X=x.instanceColor)),X!==void 0){let ne=X.normalized,he=X.itemSize,ue=e.get(X);if(ue===void 0)continue;let Ne=ue.buffer,Se=ue.type,fe=ue.bytesPerElement,q=Se===n.INT||Se===n.UNSIGNED_INT||X.gpuType===ys;if(X.isInterleavedBufferAttribute){let K=X.data,oe=K.stride,Me=X.offset;if(K.isInstancedInterleavedBuffer){for(let me=0;me<H.locationSize;me++)h(H.location+me,K.meshPerAttribute);x.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=K.meshPerAttribute*K.count)}else for(let me=0;me<H.locationSize;me++)g(H.location+me);n.bindBuffer(n.ARRAY_BUFFER,Ne);for(let me=0;me<H.locationSize;me++)E(H.location+me,he/H.locationSize,Se,ne,oe*fe,(Me+he/H.locationSize*me)*fe,q)}else{if(X.isInstancedBufferAttribute){for(let K=0;K<H.locationSize;K++)h(H.location+K,X.meshPerAttribute);x.isInstancedMesh!==!0&&P._maxInstanceCount===void 0&&(P._maxInstanceCount=X.meshPerAttribute*X.count)}else for(let K=0;K<H.locationSize;K++)g(H.location+K);n.bindBuffer(n.ARRAY_BUFFER,Ne);for(let K=0;K<H.locationSize;K++)E(H.location+K,he/H.locationSize,Se,ne,he*fe,he/H.locationSize*K*fe,q)}}else if(k!==void 0){let ne=k[J];if(ne!==void 0)switch(ne.length){case 2:n.vertexAttrib2fv(H.location,ne);break;case 3:n.vertexAttrib3fv(H.location,ne);break;case 4:n.vertexAttrib4fv(H.location,ne);break;default:n.vertexAttrib1fv(H.location,ne)}}}}I()}function C(){w();for(let x in i){let D=i[x];for(let T in D){let P=D[T];for(let O in P)l(P[O].object),delete P[O];delete D[T]}delete i[x]}}function M(x){if(i[x.id]===void 0)return;let D=i[x.id];for(let T in D){let P=D[T];for(let O in P)l(P[O].object),delete P[O];delete D[T]}delete i[x.id]}function v(x){for(let D in i){let T=i[D];if(T[x.id]===void 0)continue;let P=T[x.id];for(let O in P)l(P[O].object),delete P[O];delete T[x.id]}}function w(){B(),r=!0,s!==a&&(s=a,c(s.object))}function B(){a.geometry=null,a.program=null,a.wireframe=!1}return{setup:A,reset:w,resetDefaultState:B,dispose:C,releaseStatesOfGeometry:M,releaseStatesOfProgram:v,initAttributes:p,enableAttribute:g,disableUnusedAttributes:I}}function lu(n,e,t){let i;function a(c){i=c}function s(c,l){n.drawArrays(i,c,l),t.update(l,i,1)}function r(c,l,d){d!==0&&(n.drawArraysInstanced(i,c,l,d),t.update(l,i,d))}function A(c,l,d){if(d===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,c,0,l,0,d);let u=0;for(let f=0;f<d;f++)u+=l[f];t.update(u,i,1)}function o(c,l,d,m){if(d===0)return;let u=e.get("WEBGL_multi_draw");if(u===null)for(let f=0;f<c.length;f++)r(c[f],l[f],m[f]);else{u.multiDrawArraysInstancedWEBGL(i,c,0,l,0,m,0,d);let f=0;for(let p=0;p<d;p++)f+=l[p]*m[p];t.update(f,i,1)}}this.setMode=a,this.render=s,this.renderInstances=r,this.renderMultiDraw=A,this.renderMultiDrawInstances=o}function du(n,e,t,i){let a;function s(){if(a!==void 0)return a;if(e.has("EXT_texture_filter_anisotropic")===!0){let v=e.get("EXT_texture_filter_anisotropic");a=n.getParameter(v.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else a=0;return a}function r(v){return!(v!==kt&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_FORMAT))}function A(v){let w=v===xn&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(v!==Wt&&i.convert(v)!==n.getParameter(n.IMPLEMENTATION_COLOR_READ_TYPE)&&v!==ni&&!w)}function o(v){if(v==="highp"){if(n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.HIGH_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.HIGH_FLOAT).precision>0)return"highp";v="mediump"}return v==="mediump"&&n.getShaderPrecisionFormat(n.VERTEX_SHADER,n.MEDIUM_FLOAT).precision>0&&n.getShaderPrecisionFormat(n.FRAGMENT_SHADER,n.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let c=t.precision!==void 0?t.precision:"highp",l=o(c);l!==c&&(console.warn("THREE.WebGLRenderer:",c,"not supported, using",l,"instead."),c=l);let d=t.logarithmicDepthBuffer===!0,m=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control"),u=n.getParameter(n.MAX_TEXTURE_IMAGE_UNITS),f=n.getParameter(n.MAX_VERTEX_TEXTURE_IMAGE_UNITS),p=n.getParameter(n.MAX_TEXTURE_SIZE),g=n.getParameter(n.MAX_CUBE_MAP_TEXTURE_SIZE),h=n.getParameter(n.MAX_VERTEX_ATTRIBS),I=n.getParameter(n.MAX_VERTEX_UNIFORM_VECTORS),E=n.getParameter(n.MAX_VARYING_VECTORS),b=n.getParameter(n.MAX_FRAGMENT_UNIFORM_VECTORS),C=f>0,M=n.getParameter(n.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:s,getMaxPrecision:o,textureFormatReadable:r,textureTypeReadable:A,precision:c,logarithmicDepthBuffer:d,reversedDepthBuffer:m,maxTextures:u,maxVertexTextures:f,maxTextureSize:p,maxCubemapSize:g,maxAttributes:h,maxVertexUniforms:I,maxVaryings:E,maxFragmentUniforms:b,vertexTextures:C,maxSamples:M}}function fu(n){let e=this,t=null,i=0,a=!1,s=!1,r=new Xt,A=new Ue,o={value:null,needsUpdate:!1};this.uniform=o,this.numPlanes=0,this.numIntersection=0,this.init=function(d,m){let u=d.length!==0||m||i!==0||a;return a=m,i=d.length,u},this.beginShadows=function(){s=!0,l(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(d,m){t=l(d,m,0)},this.setState=function(d,m,u){let f=d.clippingPlanes,p=d.clipIntersection,g=d.clipShadows,h=n.get(d);if(!a||f===null||f.length===0||s&&!g)s?l(null):c();else{let I=s?0:i,E=I*4,b=h.clippingState||null;o.value=b,b=l(f,m,E,u);for(let C=0;C!==E;++C)b[C]=t[C];h.clippingState=b,this.numIntersection=p?this.numPlanes:0,this.numPlanes+=I}};function c(){o.value!==t&&(o.value=t,o.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0}function l(d,m,u,f){let p=d!==null?d.length:0,g=null;if(p!==0){if(g=o.value,f!==!0||g===null){let h=u+p*4,I=m.matrixWorldInverse;A.getNormalMatrix(I),(g===null||g.length<h)&&(g=new Float32Array(h));for(let E=0,b=u;E!==p;++E,b+=4)r.copy(d[E]).applyMatrix4(I,A),r.normal.toArray(g,b),g[b+3]=r.constant}o.value=g,o.needsUpdate=!0}return e.numPlanes=p,e.numIntersection=0,g}}function uu(n){let e=new WeakMap;function t(r,A){return A===bs?r.mapping=ji:A===Es&&(r.mapping=Wi),r}function i(r){if(r&&r.isTexture){let A=r.mapping;if(A===bs||A===Es)if(e.has(r)){let o=e.get(r).texture;return t(o,r.mapping)}else{let o=r.image;if(o&&o.height>0){let c=new Wa(o.height);return c.fromEquirectangularTexture(n,r),e.set(r,c),r.addEventListener("dispose",a),t(c.texture,r.mapping)}else return null}}return r}function a(r){let A=r.target;A.removeEventListener("dispose",a);let o=e.get(A);o!==void 0&&(e.delete(A),o.dispose())}function s(){e=new WeakMap}return{get:i,dispose:s}}var _n=4,Uc=[.125,.215,.35,.446,.526,.582],Zi=20,PA=new na,Nc=new Le,kA=null,LA=0,OA=0,GA=!1,Xi=(1+Math.sqrt(5))/2,wn=1/Xi,Pc=[new F(-Xi,wn,0),new F(Xi,wn,0),new F(-wn,0,Xi),new F(wn,0,Xi),new F(0,Xi,-wn),new F(0,Xi,wn),new F(-1,1,-1),new F(1,1,-1),new F(-1,1,1),new F(1,1,1)],gu=new F,sr=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(e,t=0,i=.1,a=100,s={}){let{size:r=256,position:A=gu}=s;kA=this._renderer.getRenderTarget(),LA=this._renderer.getActiveCubeFace(),OA=this._renderer.getActiveMipmapLevel(),GA=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(r);let o=this._allocateTargets();return o.depthBuffer=!0,this._sceneToCubeUV(e,i,a,o,A),t>0&&this._blur(o,0,0,t),this._applyPMREM(o),this._cleanup(o),o}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Oc(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Lc(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodPlanes.length;e++)this._lodPlanes[e].dispose()}_cleanup(e){this._renderer.setRenderTarget(kA,LA,OA),this._renderer.xr.enabled=GA,e.scissorTest=!1,nr(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===ji||e.mapping===Wi?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),kA=this._renderer.getRenderTarget(),LA=this._renderer.getActiveCubeFace(),OA=this._renderer.getActiveMipmapLevel(),GA=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=t||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,i={magFilter:Vt,minFilter:Vt,generateMipmaps:!1,type:xn,format:kt,colorSpace:zi,depthBuffer:!1},a=kc(e,t,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=kc(e,t,i);let{_lodMax:s}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=pu(s)),this._blurMaterial=mu(s,e,t)}return a}_compileMaterial(e){let t=new Pt(this._lodPlanes[0],e);this._renderer.compile(t,PA)}_sceneToCubeUV(e,t,i,a,s){let o=new It(90,1,t,i),c=[1,-1,1,1,1,1],l=[1,1,1,-1,-1,-1],d=this._renderer,m=d.autoClear,u=d.toneMapping;d.getClearColor(Nc),d.toneMapping=gi,d.autoClear=!1,d.state.buffers.depth.getReversed()&&(d.setRenderTarget(a),d.clearDepth(),d.setRenderTarget(null));let p=new qn({name:"PMREM.Background",side:Bt,depthWrite:!1,depthTest:!1}),g=new Pt(new En,p),h=!1,I=e.background;I?I.isColor&&(p.color.copy(I),e.background=null,h=!0):(p.color.copy(Nc),h=!0);for(let E=0;E<6;E++){let b=E%3;b===0?(o.up.set(0,c[E],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x+l[E],s.y,s.z)):b===1?(o.up.set(0,0,c[E]),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y+l[E],s.z)):(o.up.set(0,c[E],0),o.position.set(s.x,s.y,s.z),o.lookAt(s.x,s.y,s.z+l[E]));let C=this._cubeSize;nr(a,b*C,E>2?C:0,C,C),d.setRenderTarget(a),h&&d.render(g,o),d.render(e,o)}g.geometry.dispose(),g.material.dispose(),d.toneMapping=u,d.autoClear=m,e.background=I}_textureToCubeUV(e,t){let i=this._renderer,a=e.mapping===ji||e.mapping===Wi;a?(this._cubemapMaterial===null&&(this._cubemapMaterial=Oc()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Lc());let s=a?this._cubemapMaterial:this._equirectMaterial,r=new Pt(this._lodPlanes[0],s),A=s.uniforms;A.envMap.value=e;let o=this._cubeSize;nr(t,0,0,3*o,2*o),i.setRenderTarget(t),i.render(r,PA)}_applyPMREM(e){let t=this._renderer,i=t.autoClear;t.autoClear=!1;let a=this._lodPlanes.length;for(let s=1;s<a;s++){let r=Math.sqrt(this._sigmas[s]*this._sigmas[s]-this._sigmas[s-1]*this._sigmas[s-1]),A=Pc[(a-s-1)%Pc.length];this._blur(e,s-1,s,r,A)}t.autoClear=i}_blur(e,t,i,a,s){let r=this._pingPongRenderTarget;this._halfBlur(e,r,t,i,a,"latitudinal",s),this._halfBlur(r,e,i,i,a,"longitudinal",s)}_halfBlur(e,t,i,a,s,r,A){let o=this._renderer,c=this._blurMaterial;r!=="latitudinal"&&r!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");let l=3,d=new Pt(this._lodPlanes[a],c),m=c.uniforms,u=this._sizeLods[i]-1,f=isFinite(s)?Math.PI/(2*u):2*Math.PI/(2*Zi-1),p=s/f,g=isFinite(s)?1+Math.floor(l*p):Zi;g>Zi&&console.warn(`sigmaRadians, ${s}, is too large and will clip, as it requested ${g} samples when the maximum is set to ${Zi}`);let h=[],I=0;for(let v=0;v<Zi;++v){let w=v/p,B=Math.exp(-w*w/2);h.push(B),v===0?I+=B:v<g&&(I+=2*B)}for(let v=0;v<h.length;v++)h[v]=h[v]/I;m.envMap.value=e.texture,m.samples.value=g,m.weights.value=h,m.latitudinal.value=r==="latitudinal",A&&(m.poleAxis.value=A);let{_lodMax:E}=this;m.dTheta.value=f,m.mipInt.value=E-i;let b=this._sizeLods[a],C=3*b*(a>E-_n?a-E+_n:0),M=4*(this._cubeSize-b);nr(t,C,M,3*b,2*b),o.setRenderTarget(t),o.render(d,PA)}};function pu(n){let e=[],t=[],i=[],a=n,s=n-_n+1+Uc.length;for(let r=0;r<s;r++){let A=Math.pow(2,a);t.push(A);let o=1/A;r>n-_n?o=Uc[r-n+_n-1]:r===0&&(o=0),i.push(o);let c=1/(A-2),l=-c,d=1+c,m=[l,l,d,l,d,d,l,l,d,d,l,d],u=6,f=6,p=3,g=2,h=1,I=new Float32Array(p*f*u),E=new Float32Array(g*f*u),b=new Float32Array(h*f*u);for(let M=0;M<u;M++){let v=M%3*2/3-1,w=M>2?0:-1,B=[v,w,0,v+2/3,w,0,v+2/3,w+1,0,v,w,0,v+2/3,w+1,0,v,w+1,0];I.set(B,p*f*M),E.set(m,g*f*M);let x=[M,M,M,M,M,M];b.set(x,h*f*M)}let C=new bt;C.setAttribute("position",new Qt(I,p)),C.setAttribute("uv",new Qt(E,g)),C.setAttribute("faceIndex",new Qt(b,h)),e.push(C),a>_n&&a--}return{lodPlanes:e,sizeLods:t,sigmas:i}}function kc(n,e,t){let i=new $t(n,e,t);return i.texture.mapping=aa,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function nr(n,e,t,i,a){n.viewport.set(e,t,i,a),n.scissor.set(e,t,i,a)}function mu(n,e,t){let i=new Float32Array(Zi),a=new F(0,1,0);return new jt({name:"SphericalGaussianBlur",defines:{n:Zi,CUBEUV_TEXEL_WIDTH:1/e,CUBEUV_TEXEL_HEIGHT:1/t,CUBEUV_MAX_MIP:`${n}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:i},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:a}},vertexShader:XA(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:ui,depthTest:!1,depthWrite:!1})}function Lc(){return new jt({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:XA(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:ui,depthTest:!1,depthWrite:!1})}function Oc(){return new jt({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:XA(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:ui,depthTest:!1,depthWrite:!1})}function XA(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function Iu(n){let e=new WeakMap,t=null;function i(A){if(A&&A.isTexture){let o=A.mapping,c=o===bs||o===Es,l=o===ji||o===Wi;if(c||l){let d=e.get(A),m=d!==void 0?d.texture.pmremVersion:0;if(A.isRenderTargetTexture&&A.pmremVersion!==m)return t===null&&(t=new sr(n)),d=c?t.fromEquirectangular(A,d):t.fromCubemap(A,d),d.texture.pmremVersion=A.pmremVersion,e.set(A,d),d.texture;if(d!==void 0)return d.texture;{let u=A.image;return c&&u&&u.height>0||l&&u&&a(u)?(t===null&&(t=new sr(n)),d=c?t.fromEquirectangular(A):t.fromCubemap(A),d.texture.pmremVersion=A.pmremVersion,e.set(A,d),A.addEventListener("dispose",s),d.texture):null}}}return A}function a(A){let o=0,c=6;for(let l=0;l<c;l++)A[l]!==void 0&&o++;return o===c}function s(A){let o=A.target;o.removeEventListener("dispose",s);let c=e.get(o);c!==void 0&&(e.delete(o),c.dispose())}function r(){e=new WeakMap,t!==null&&(t.dispose(),t=null)}return{get:i,dispose:r}}function bu(n){let e={};function t(i){if(e[i]!==void 0)return e[i];let a;switch(i){case"WEBGL_depth_texture":a=n.getExtension("WEBGL_depth_texture")||n.getExtension("MOZ_WEBGL_depth_texture")||n.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":a=n.getExtension("EXT_texture_filter_anisotropic")||n.getExtension("MOZ_EXT_texture_filter_anisotropic")||n.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":a=n.getExtension("WEBGL_compressed_texture_s3tc")||n.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":a=n.getExtension("WEBGL_compressed_texture_pvrtc")||n.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:a=n.getExtension(i)}return e[i]=a,a}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let a=t(i);return a===null&&mn("THREE.WebGLRenderer: "+i+" extension not supported."),a}}}function Eu(n,e,t,i){let a={},s=new WeakMap;function r(d){let m=d.target;m.index!==null&&e.remove(m.index);for(let f in m.attributes)e.remove(m.attributes[f]);m.removeEventListener("dispose",r),delete a[m.id];let u=s.get(m);u&&(e.remove(u),s.delete(m)),i.releaseStatesOfGeometry(m),m.isInstancedBufferGeometry===!0&&delete m._maxInstanceCount,t.memory.geometries--}function A(d,m){return a[m.id]===!0||(m.addEventListener("dispose",r),a[m.id]=!0,t.memory.geometries++),m}function o(d){let m=d.attributes;for(let u in m)e.update(m[u],n.ARRAY_BUFFER)}function c(d){let m=[],u=d.index,f=d.attributes.position,p=0;if(u!==null){let I=u.array;p=u.version;for(let E=0,b=I.length;E<b;E+=3){let C=I[E+0],M=I[E+1],v=I[E+2];m.push(C,M,M,v,v,C)}}else if(f!==void 0){let I=f.array;p=f.version;for(let E=0,b=I.length/3-1;E<b;E+=3){let C=E+0,M=E+1,v=E+2;m.push(C,M,M,v,v,C)}}else return;let g=new(TA(m)?Wn:jn)(m,1);g.version=p;let h=s.get(d);h&&e.remove(h),s.set(d,g)}function l(d){let m=s.get(d);if(m){let u=d.index;u!==null&&m.version<u.version&&c(d)}else c(d);return s.get(d)}return{get:A,update:o,getWireframeAttribute:l}}function Cu(n,e,t){let i;function a(m){i=m}let s,r;function A(m){s=m.type,r=m.bytesPerElement}function o(m,u){n.drawElements(i,u,s,m*r),t.update(u,i,1)}function c(m,u,f){f!==0&&(n.drawElementsInstanced(i,u,s,m*r,f),t.update(u,i,f))}function l(m,u,f){if(f===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,u,0,s,m,0,f);let g=0;for(let h=0;h<f;h++)g+=u[h];t.update(g,i,1)}function d(m,u,f,p){if(f===0)return;let g=e.get("WEBGL_multi_draw");if(g===null)for(let h=0;h<m.length;h++)c(m[h]/r,u[h],p[h]);else{g.multiDrawElementsInstancedWEBGL(i,u,0,s,m,0,p,0,f);let h=0;for(let I=0;I<f;I++)h+=u[I]*p[I];t.update(h,i,1)}}this.setMode=a,this.setIndex=A,this.render=o,this.renderInstances=c,this.renderMultiDraw=l,this.renderMultiDrawInstances=d}function yu(n){let e={geometries:0,textures:0},t={frame:0,calls:0,triangles:0,points:0,lines:0};function i(s,r,A){switch(t.calls++,r){case n.TRIANGLES:t.triangles+=A*(s/3);break;case n.LINES:t.lines+=A*(s/2);break;case n.LINE_STRIP:t.lines+=A*(s-1);break;case n.LINE_LOOP:t.lines+=A*s;break;case n.POINTS:t.points+=A*s;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",r);break}}function a(){t.calls=0,t.triangles=0,t.points=0,t.lines=0}return{memory:e,render:t,programs:null,autoReset:!0,reset:a,update:i}}function Bu(n,e,t){let i=new WeakMap,a=new rt;function s(r,A,o){let c=r.morphTargetInfluences,l=A.morphAttributes.position||A.morphAttributes.normal||A.morphAttributes.color,d=l!==void 0?l.length:0,m=i.get(A);if(m===void 0||m.count!==d){let B=function(){v.dispose(),i.delete(A),A.removeEventListener("dispose",B)};m!==void 0&&m.texture.dispose();let u=A.morphAttributes.position!==void 0,f=A.morphAttributes.normal!==void 0,p=A.morphAttributes.color!==void 0,g=A.morphAttributes.position||[],h=A.morphAttributes.normal||[],I=A.morphAttributes.color||[],E=0;u===!0&&(E=1),f===!0&&(E=2),p===!0&&(E=3);let b=A.attributes.position.count*E,C=1;b>e.maxTextureSize&&(C=Math.ceil(b/e.maxTextureSize),b=e.maxTextureSize);let M=new Float32Array(b*C*4*d),v=new Vn(M,b,C,d);v.type=ni,v.needsUpdate=!0;let w=E*4;for(let x=0;x<d;x++){let D=g[x],T=h[x],P=I[x],O=b*C*4*x;for(let G=0;G<D.count;G++){let k=G*w;u===!0&&(a.fromBufferAttribute(D,G),M[O+k+0]=a.x,M[O+k+1]=a.y,M[O+k+2]=a.z,M[O+k+3]=0),f===!0&&(a.fromBufferAttribute(T,G),M[O+k+4]=a.x,M[O+k+5]=a.y,M[O+k+6]=a.z,M[O+k+7]=0),p===!0&&(a.fromBufferAttribute(P,G),M[O+k+8]=a.x,M[O+k+9]=a.y,M[O+k+10]=a.z,M[O+k+11]=P.itemSize===4?a.w:1)}}m={count:d,texture:v,size:new ze(b,C)},i.set(A,m),A.addEventListener("dispose",B)}if(r.isInstancedMesh===!0&&r.morphTexture!==null)o.getUniforms().setValue(n,"morphTexture",r.morphTexture,t);else{let u=0;for(let p=0;p<c.length;p++)u+=c[p];let f=A.morphTargetsRelative?1:1-u;o.getUniforms().setValue(n,"morphTargetBaseInfluence",f),o.getUniforms().setValue(n,"morphTargetInfluences",c)}o.getUniforms().setValue(n,"morphTargetsTexture",m.texture,t),o.getUniforms().setValue(n,"morphTargetsTextureSize",m.size)}return{update:s}}function xu(n,e,t,i){let a=new WeakMap;function s(o){let c=i.render.frame,l=o.geometry,d=e.get(o,l);if(a.get(d)!==c&&(e.update(d),a.set(d,c)),o.isInstancedMesh&&(o.hasEventListener("dispose",A)===!1&&o.addEventListener("dispose",A),a.get(o)!==c&&(t.update(o.instanceMatrix,n.ARRAY_BUFFER),o.instanceColor!==null&&t.update(o.instanceColor,n.ARRAY_BUFFER),a.set(o,c))),o.isSkinnedMesh){let m=o.skeleton;a.get(m)!==c&&(m.update(),a.set(m,c))}return d}function r(){a=new WeakMap}function A(o){let c=o.target;c.removeEventListener("dispose",A),t.remove(c.instanceMatrix),c.instanceColor!==null&&t.remove(c.instanceColor)}return{update:s,dispose:r}}var rh=new Mt,Gc=new Xn(1,1),Ah=new Vn,oh=new qa,ch=new Jn,Hc=[],zc=[],Vc=new Float32Array(16),qc=new Float32Array(9),jc=new Float32Array(4);function Qn(n,e,t){let i=n[0];if(i<=0||i>0)return n;let a=e*t,s=Hc[a];if(s===void 0&&(s=new Float32Array(a),Hc[a]=s),e!==0){i.toArray(s,0);for(let r=1,A=0;r!==e;++r)A+=t,n[r].toArray(s,A)}return s}function ht(n,e){if(n.length!==e.length)return!1;for(let t=0,i=n.length;t<i;t++)if(n[t]!==e[t])return!1;return!0}function lt(n,e){for(let t=0,i=e.length;t<i;t++)n[t]=e[t]}function rr(n,e){let t=zc[e];t===void 0&&(t=new Int32Array(e),zc[e]=t);for(let i=0;i!==e;++i)t[i]=n.allocateTextureUnit();return t}function Mu(n,e){let t=this.cache;t[0]!==e&&(n.uniform1f(this.addr,e),t[0]=e)}function Su(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ht(t,e))return;n.uniform2fv(this.addr,e),lt(t,e)}}function vu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)(t[0]!==e.r||t[1]!==e.g||t[2]!==e.b)&&(n.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(ht(t,e))return;n.uniform3fv(this.addr,e),lt(t,e)}}function wu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ht(t,e))return;n.uniform4fv(this.addr,e),lt(t,e)}}function _u(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(ht(t,e))return;n.uniformMatrix2fv(this.addr,!1,e),lt(t,e)}else{if(ht(t,i))return;jc.set(i),n.uniformMatrix2fv(this.addr,!1,jc),lt(t,i)}}function Du(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(ht(t,e))return;n.uniformMatrix3fv(this.addr,!1,e),lt(t,e)}else{if(ht(t,i))return;qc.set(i),n.uniformMatrix3fv(this.addr,!1,qc),lt(t,i)}}function Qu(n,e){let t=this.cache,i=e.elements;if(i===void 0){if(ht(t,e))return;n.uniformMatrix4fv(this.addr,!1,e),lt(t,e)}else{if(ht(t,i))return;Vc.set(i),n.uniformMatrix4fv(this.addr,!1,Vc),lt(t,i)}}function Tu(n,e){let t=this.cache;t[0]!==e&&(n.uniform1i(this.addr,e),t[0]=e)}function Ru(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ht(t,e))return;n.uniform2iv(this.addr,e),lt(t,e)}}function Fu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(ht(t,e))return;n.uniform3iv(this.addr,e),lt(t,e)}}function Uu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ht(t,e))return;n.uniform4iv(this.addr,e),lt(t,e)}}function Nu(n,e){let t=this.cache;t[0]!==e&&(n.uniform1ui(this.addr,e),t[0]=e)}function Pu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y)&&(n.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(ht(t,e))return;n.uniform2uiv(this.addr,e),lt(t,e)}}function ku(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z)&&(n.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(ht(t,e))return;n.uniform3uiv(this.addr,e),lt(t,e)}}function Lu(n,e){let t=this.cache;if(e.x!==void 0)(t[0]!==e.x||t[1]!==e.y||t[2]!==e.z||t[3]!==e.w)&&(n.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(ht(t,e))return;n.uniform4uiv(this.addr,e),lt(t,e)}}function Ou(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a);let s;this.type===n.SAMPLER_2D_SHADOW?(Gc.compareFunction=_A,s=Gc):s=rh,t.setTexture2D(e||s,a)}function Gu(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTexture3D(e||oh,a)}function Hu(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTextureCube(e||ch,a)}function zu(n,e,t){let i=this.cache,a=t.allocateTextureUnit();i[0]!==a&&(n.uniform1i(this.addr,a),i[0]=a),t.setTexture2DArray(e||Ah,a)}function Vu(n){switch(n){case 5126:return Mu;case 35664:return Su;case 35665:return vu;case 35666:return wu;case 35674:return _u;case 35675:return Du;case 35676:return Qu;case 5124:case 35670:return Tu;case 35667:case 35671:return Ru;case 35668:case 35672:return Fu;case 35669:case 35673:return Uu;case 5125:return Nu;case 36294:return Pu;case 36295:return ku;case 36296:return Lu;case 35678:case 36198:case 36298:case 36306:case 35682:return Ou;case 35679:case 36299:case 36307:return Gu;case 35680:case 36300:case 36308:case 36293:return Hu;case 36289:case 36303:case 36311:case 36292:return zu}}function qu(n,e){n.uniform1fv(this.addr,e)}function ju(n,e){let t=Qn(e,this.size,2);n.uniform2fv(this.addr,t)}function Wu(n,e){let t=Qn(e,this.size,3);n.uniform3fv(this.addr,t)}function Ku(n,e){let t=Qn(e,this.size,4);n.uniform4fv(this.addr,t)}function Ju(n,e){let t=Qn(e,this.size,4);n.uniformMatrix2fv(this.addr,!1,t)}function Yu(n,e){let t=Qn(e,this.size,9);n.uniformMatrix3fv(this.addr,!1,t)}function Xu(n,e){let t=Qn(e,this.size,16);n.uniformMatrix4fv(this.addr,!1,t)}function Zu(n,e){n.uniform1iv(this.addr,e)}function $u(n,e){n.uniform2iv(this.addr,e)}function eg(n,e){n.uniform3iv(this.addr,e)}function tg(n,e){n.uniform4iv(this.addr,e)}function ig(n,e){n.uniform1uiv(this.addr,e)}function ng(n,e){n.uniform2uiv(this.addr,e)}function ag(n,e){n.uniform3uiv(this.addr,e)}function sg(n,e){n.uniform4uiv(this.addr,e)}function rg(n,e,t){let i=this.cache,a=e.length,s=rr(t,a);ht(i,s)||(n.uniform1iv(this.addr,s),lt(i,s));for(let r=0;r!==a;++r)t.setTexture2D(e[r]||rh,s[r])}function Ag(n,e,t){let i=this.cache,a=e.length,s=rr(t,a);ht(i,s)||(n.uniform1iv(this.addr,s),lt(i,s));for(let r=0;r!==a;++r)t.setTexture3D(e[r]||oh,s[r])}function og(n,e,t){let i=this.cache,a=e.length,s=rr(t,a);ht(i,s)||(n.uniform1iv(this.addr,s),lt(i,s));for(let r=0;r!==a;++r)t.setTextureCube(e[r]||ch,s[r])}function cg(n,e,t){let i=this.cache,a=e.length,s=rr(t,a);ht(i,s)||(n.uniform1iv(this.addr,s),lt(i,s));for(let r=0;r!==a;++r)t.setTexture2DArray(e[r]||Ah,s[r])}function hg(n){switch(n){case 5126:return qu;case 35664:return ju;case 35665:return Wu;case 35666:return Ku;case 35674:return Ju;case 35675:return Yu;case 35676:return Xu;case 5124:case 35670:return Zu;case 35667:case 35671:return $u;case 35668:case 35672:return eg;case 35669:case 35673:return tg;case 5125:return ig;case 36294:return ng;case 36295:return ag;case 36296:return sg;case 35678:case 36198:case 36298:case 36306:case 35682:return rg;case 35679:case 36299:case 36307:return Ag;case 35680:case 36300:case 36308:case 36293:return og;case 36289:case 36303:case 36311:case 36292:return cg}}var zA=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=Vu(t.type)}},VA=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=hg(t.type)}},qA=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let a=this.seq;for(let s=0,r=a.length;s!==r;++s){let A=a[s];A.setValue(e,t[A.id],i)}}},HA=/(\w+)(\])?(\[|\.)?/g;function Wc(n,e){n.seq.push(e),n.map[e.id]=e}function lg(n,e,t){let i=n.name,a=i.length;for(HA.lastIndex=0;;){let s=HA.exec(i),r=HA.lastIndex,A=s[1],o=s[2]==="]",c=s[3];if(o&&(A=A|0),c===void 0||c==="["&&r+2===a){Wc(t,c===void 0?new zA(A,n,e):new VA(A,n,e));break}else{let d=t.map[A];d===void 0&&(d=new qA(A),Wc(t,d)),t=d}}}var Dn=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let s=e.getActiveUniform(t,a),r=e.getUniformLocation(t,s.name);lg(s,r,this)}}setValue(e,t,i,a){let s=this.map[t];s!==void 0&&s.setValue(e,i,a)}setOptional(e,t,i){let a=t[i];a!==void 0&&this.setValue(e,i,a)}static upload(e,t,i,a){for(let s=0,r=t.length;s!==r;++s){let A=t[s],o=i[A.id];o.needsUpdate!==!1&&A.setValue(e,o.value,a)}}static seqWithValue(e,t){let i=[];for(let a=0,s=e.length;a!==s;++a){let r=e[a];r.id in t&&i.push(r)}return i}};function Kc(n,e,t){let i=n.createShader(e);return n.shaderSource(i,t),n.compileShader(i),i}var dg=37297,fg=0;function ug(n,e){let t=n.split(`
`),i=[],a=Math.max(e-6,0),s=Math.min(e+6,t.length);for(let r=a;r<s;r++){let A=r+1;i.push(`${A===e?">":" "} ${A}: ${t[r]}`)}return i.join(`
`)}var Jc=new Ue;function gg(n){qe._getMatrix(Jc,qe.workingColorSpace,n);let e=`mat3( ${Jc.elements.map(t=>t.toFixed(4))} )`;switch(qe.getTransfer(n)){case Gn:return[e,"LinearTransferOETF"];case Je:return[e,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",n),[e,"LinearTransferOETF"]}}function Yc(n,e,t){let i=n.getShaderParameter(e,n.COMPILE_STATUS),s=(n.getShaderInfoLog(e)||"").trim();if(i&&s==="")return"";let r=/ERROR: 0:(\d+)/.exec(s);if(r){let A=parseInt(r[1]);return t.toUpperCase()+`

`+s+`

`+ug(n.getShaderSource(e),A)}else return s}function pg(n,e){let t=gg(e);return[`vec4 ${n}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}function mg(n,e){let t;switch(e){case dc:t="Linear";break;case fc:t="Reinhard";break;case uc:t="Cineon";break;case gc:t="ACESFilmic";break;case mc:t="AgX";break;case Ic:t="Neutral";break;case pc:t="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",e),t="Linear"}return"vec3 "+n+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var ar=new F;function Ig(){qe.getLuminanceCoefficients(ar);let n=ar.x.toFixed(4),e=ar.y.toFixed(4),t=ar.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${n}, ${e}, ${t} );`,"	return dot( weights, rgb );","}"].join(`
`)}function bg(n){return[n.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",n.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(ha).join(`
`)}function Eg(n){let e=[];for(let t in n){let i=n[t];i!==!1&&e.push("#define "+t+" "+i)}return e.join(`
`)}function Cg(n,e){let t={},i=n.getProgramParameter(e,n.ACTIVE_ATTRIBUTES);for(let a=0;a<i;a++){let s=n.getActiveAttrib(e,a),r=s.name,A=1;s.type===n.FLOAT_MAT2&&(A=2),s.type===n.FLOAT_MAT3&&(A=3),s.type===n.FLOAT_MAT4&&(A=4),t[r]={type:s.type,location:n.getAttribLocation(e,r),locationSize:A}}return t}function ha(n){return n!==""}function Xc(n,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return n.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Zc(n,e){return n.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var yg=/^[ \t]*#include +<([\w\d./]+)>/gm;function jA(n){return n.replace(yg,xg)}var Bg=new Map;function xg(n,e){let t=Oe[e];if(t===void 0){let i=Bg.get(e);if(i!==void 0)t=Oe[i],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i);else throw new Error("Can not resolve #include <"+e+">")}return jA(t)}var Mg=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function $c(n){return n.replace(Mg,Sg)}function Sg(n,e,t,i){let a="";for(let s=parseInt(e);s<parseInt(t);s++)a+=i.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return a}function eh(n){let e=`precision ${n.precision} float;
	precision ${n.precision} int;
	precision ${n.precision} sampler2D;
	precision ${n.precision} samplerCube;
	precision ${n.precision} sampler3D;
	precision ${n.precision} sampler2DArray;
	precision ${n.precision} sampler2DShadow;
	precision ${n.precision} samplerCubeShadow;
	precision ${n.precision} sampler2DArrayShadow;
	precision ${n.precision} isampler2D;
	precision ${n.precision} isampler3D;
	precision ${n.precision} isamplerCube;
	precision ${n.precision} isampler2DArray;
	precision ${n.precision} usampler2D;
	precision ${n.precision} usampler3D;
	precision ${n.precision} usamplerCube;
	precision ${n.precision} usampler2DArray;
	`;return n.precision==="highp"?e+=`
#define HIGH_PRECISION`:n.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:n.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}function vg(n){let e="SHADOWMAP_TYPE_BASIC";return n.shadowMapType===uA?e="SHADOWMAP_TYPE_PCF":n.shadowMapType===qo?e="SHADOWMAP_TYPE_PCF_SOFT":n.shadowMapType===ti&&(e="SHADOWMAP_TYPE_VSM"),e}function wg(n){let e="ENVMAP_TYPE_CUBE";if(n.envMap)switch(n.envMapMode){case ji:case Wi:e="ENVMAP_TYPE_CUBE";break;case aa:e="ENVMAP_TYPE_CUBE_UV";break}return e}function _g(n){let e="ENVMAP_MODE_REFLECTION";if(n.envMap)switch(n.envMapMode){case Wi:e="ENVMAP_MODE_REFRACTION";break}return e}function Dg(n){let e="ENVMAP_BLENDING_NONE";if(n.envMap)switch(n.combine){case IA:e="ENVMAP_BLENDING_MULTIPLY";break;case hc:e="ENVMAP_BLENDING_MIX";break;case lc:e="ENVMAP_BLENDING_ADD";break}return e}function Qg(n){let e=n.envMapCubeUVHeight;if(e===null)return null;let t=Math.log2(e)-2,i=1/e;return{texelWidth:1/(3*Math.max(Math.pow(2,t),112)),texelHeight:i,maxMip:t}}function Tg(n,e,t,i){let a=n.getContext(),s=t.defines,r=t.vertexShader,A=t.fragmentShader,o=vg(t),c=wg(t),l=_g(t),d=Dg(t),m=Qg(t),u=bg(t),f=Eg(s),p=a.createProgram(),g,h,I=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(ha).join(`
`),g.length>0&&(g+=`
`),h=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f].filter(ha).join(`
`),h.length>0&&(h+=`
`)):(g=[eh(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+l:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+o:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(ha).join(`
`),h=[eh(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,f,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+l:"",t.envMap?"#define "+d:"",m?"#define CUBEUV_TEXEL_WIDTH "+m.texelWidth:"",m?"#define CUBEUV_TEXEL_HEIGHT "+m.texelHeight:"",m?"#define CUBEUV_MAX_MIP "+m.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor||t.batchingColor?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+o:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==gi?"#define TONE_MAPPING":"",t.toneMapping!==gi?Oe.tonemapping_pars_fragment:"",t.toneMapping!==gi?mg("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Oe.colorspace_pars_fragment,pg("linearToOutputTexel",t.outputColorSpace),Ig(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(ha).join(`
`)),r=jA(r),r=Xc(r,t),r=Zc(r,t),A=jA(A),A=Xc(A,t),A=Zc(A,t),r=$c(r),A=$c(A),t.isRawShaderMaterial!==!0&&(I=`#version 300 es
`,g=[u,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+g,h=["#define varying in",t.glslVersion===DA?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===DA?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+h);let E=I+g+r,b=I+h+A,C=Kc(a,a.VERTEX_SHADER,E),M=Kc(a,a.FRAGMENT_SHADER,b);a.attachShader(p,C),a.attachShader(p,M),t.index0AttributeName!==void 0?a.bindAttribLocation(p,0,t.index0AttributeName):t.morphTargets===!0&&a.bindAttribLocation(p,0,"position"),a.linkProgram(p);function v(D){if(n.debug.checkShaderErrors){let T=a.getProgramInfoLog(p)||"",P=a.getShaderInfoLog(C)||"",O=a.getShaderInfoLog(M)||"",G=T.trim(),k=P.trim(),J=O.trim(),H=!0,X=!0;if(a.getProgramParameter(p,a.LINK_STATUS)===!1)if(H=!1,typeof n.debug.onShaderError=="function")n.debug.onShaderError(a,p,C,M);else{let ne=Yc(a,C,"vertex"),he=Yc(a,M,"fragment");console.error("THREE.WebGLProgram: Shader Error "+a.getError()+" - VALIDATE_STATUS "+a.getProgramParameter(p,a.VALIDATE_STATUS)+`

Material Name: `+D.name+`
Material Type: `+D.type+`

Program Info Log: `+G+`
`+ne+`
`+he)}else G!==""?console.warn("THREE.WebGLProgram: Program Info Log:",G):(k===""||J==="")&&(X=!1);X&&(D.diagnostics={runnable:H,programLog:G,vertexShader:{log:k,prefix:g},fragmentShader:{log:J,prefix:h}})}a.deleteShader(C),a.deleteShader(M),w=new Dn(a,p),B=Cg(a,p)}let w;this.getUniforms=function(){return w===void 0&&v(this),w};let B;this.getAttributes=function(){return B===void 0&&v(this),B};let x=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return x===!1&&(x=a.getProgramParameter(p,dg)),x},this.destroy=function(){i.releaseStatesOfProgram(this),a.deleteProgram(p),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=fg++,this.cacheKey=e,this.usedTimes=1,this.program=p,this.vertexShader=C,this.fragmentShader=M,this}var Rg=0,WA=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e){let t=e.vertexShader,i=e.fragmentShader,a=this._getShaderStage(t),s=this._getShaderStage(i),r=this._getShaderCacheForMaterial(e);return r.has(a)===!1&&(r.add(a),a.usedTimes++),r.has(s)===!1&&(r.add(s),s.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderID(e){return this._getShaderStage(e.vertexShader).id}getFragmentShaderID(e){return this._getShaderStage(e.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new KA(e),t.set(e,i)),i}},KA=class{constructor(e){this.id=Rg++,this.code=e,this.usedTimes=0}};function Fg(n,e,t,i,a,s,r){let A=new bn,o=new WA,c=new Set,l=[],d=a.logarithmicDepthBuffer,m=a.vertexTextures,u=a.precision,f={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function p(B){return c.add(B),B===0?"uv":`uv${B}`}function g(B,x,D,T,P){let O=T.fog,G=P.geometry,k=B.isMeshStandardMaterial?T.environment:null,J=(B.isMeshStandardMaterial?t:e).get(B.envMap||k),H=J&&J.mapping===aa?J.image.height:null,X=f[B.type];B.precision!==null&&(u=a.getMaxPrecision(B.precision),u!==B.precision&&console.warn("THREE.WebGLProgram.getParameters:",B.precision,"not supported, using",u,"instead."));let ne=G.morphAttributes.position||G.morphAttributes.normal||G.morphAttributes.color,he=ne!==void 0?ne.length:0,ue=0;G.morphAttributes.position!==void 0&&(ue=1),G.morphAttributes.normal!==void 0&&(ue=2),G.morphAttributes.color!==void 0&&(ue=3);let Ne,Se,fe,q;if(X){let Ke=ai[X];Ne=Ke.vertexShader,Se=Ke.fragmentShader}else Ne=B.vertexShader,Se=B.fragmentShader,o.update(B),fe=o.getVertexShaderID(B),q=o.getFragmentShaderID(B);let K=n.getRenderTarget(),oe=n.state.buffers.depth.getReversed(),Me=P.isInstancedMesh===!0,me=P.isBatchedMesh===!0,Ge=!!B.map,gt=!!B.matcap,Q=!!J,it=!!B.aoMap,Fe=!!B.lightMap,Qe=!!B.bumpMap,be=!!B.normalMap,nt=!!B.displacementMap,Ee=!!B.emissiveMap,ke=!!B.metalnessMap,dt=!!B.roughnessMap,ot=B.anisotropy>0,_=B.clearcoat>0,y=B.dispersion>0,L=B.iridescence>0,W=B.sheen>0,Z=B.transmission>0,j=ot&&!!B.anisotropyMap,xe=_&&!!B.clearcoatMap,ae=_&&!!B.clearcoatNormalMap,Ce=_&&!!B.clearcoatRoughnessMap,ye=L&&!!B.iridescenceMap,te=L&&!!B.iridescenceThicknessMap,le=W&&!!B.sheenColorMap,De=W&&!!B.sheenRoughnessMap,Be=!!B.specularMap,Ae=!!B.specularColorMap,Pe=!!B.specularIntensityMap,R=Z&&!!B.transmissionMap,ie=Z&&!!B.thicknessMap,se=!!B.gradientMap,ge=!!B.alphaMap,$=B.alphaTest>0,Y=!!B.alphaHash,Ie=!!B.extensions,Re=gi;B.toneMapped&&(K===null||K.isXRRenderTarget===!0)&&(Re=n.toneMapping);let $e={shaderID:X,shaderType:B.type,shaderName:B.name,vertexShader:Ne,fragmentShader:Se,defines:B.defines,customVertexShaderID:fe,customFragmentShaderID:q,isRawShaderMaterial:B.isRawShaderMaterial===!0,glslVersion:B.glslVersion,precision:u,batching:me,batchingColor:me&&P._colorsTexture!==null,instancing:Me,instancingColor:Me&&P.instanceColor!==null,instancingMorph:Me&&P.morphTexture!==null,supportsVertexTextures:m,outputColorSpace:K===null?n.outputColorSpace:K.isXRRenderTarget===!0?K.texture.colorSpace:zi,alphaToCoverage:!!B.alphaToCoverage,map:Ge,matcap:gt,envMap:Q,envMapMode:Q&&J.mapping,envMapCubeUVHeight:H,aoMap:it,lightMap:Fe,bumpMap:Qe,normalMap:be,displacementMap:m&&nt,emissiveMap:Ee,normalMapObjectSpace:be&&B.normalMapType===yc,normalMapTangentSpace:be&&B.normalMapType===wA,metalnessMap:ke,roughnessMap:dt,anisotropy:ot,anisotropyMap:j,clearcoat:_,clearcoatMap:xe,clearcoatNormalMap:ae,clearcoatRoughnessMap:Ce,dispersion:y,iridescence:L,iridescenceMap:ye,iridescenceThicknessMap:te,sheen:W,sheenColorMap:le,sheenRoughnessMap:De,specularMap:Be,specularColorMap:Ae,specularIntensityMap:Pe,transmission:Z,transmissionMap:R,thicknessMap:ie,gradientMap:se,opaque:B.transparent===!1&&B.blending===Gi&&B.alphaToCoverage===!1,alphaMap:ge,alphaTest:$,alphaHash:Y,combine:B.combine,mapUv:Ge&&p(B.map.channel),aoMapUv:it&&p(B.aoMap.channel),lightMapUv:Fe&&p(B.lightMap.channel),bumpMapUv:Qe&&p(B.bumpMap.channel),normalMapUv:be&&p(B.normalMap.channel),displacementMapUv:nt&&p(B.displacementMap.channel),emissiveMapUv:Ee&&p(B.emissiveMap.channel),metalnessMapUv:ke&&p(B.metalnessMap.channel),roughnessMapUv:dt&&p(B.roughnessMap.channel),anisotropyMapUv:j&&p(B.anisotropyMap.channel),clearcoatMapUv:xe&&p(B.clearcoatMap.channel),clearcoatNormalMapUv:ae&&p(B.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Ce&&p(B.clearcoatRoughnessMap.channel),iridescenceMapUv:ye&&p(B.iridescenceMap.channel),iridescenceThicknessMapUv:te&&p(B.iridescenceThicknessMap.channel),sheenColorMapUv:le&&p(B.sheenColorMap.channel),sheenRoughnessMapUv:De&&p(B.sheenRoughnessMap.channel),specularMapUv:Be&&p(B.specularMap.channel),specularColorMapUv:Ae&&p(B.specularColorMap.channel),specularIntensityMapUv:Pe&&p(B.specularIntensityMap.channel),transmissionMapUv:R&&p(B.transmissionMap.channel),thicknessMapUv:ie&&p(B.thicknessMap.channel),alphaMapUv:ge&&p(B.alphaMap.channel),vertexTangents:!!G.attributes.tangent&&(be||ot),vertexColors:B.vertexColors,vertexAlphas:B.vertexColors===!0&&!!G.attributes.color&&G.attributes.color.itemSize===4,pointsUvs:P.isPoints===!0&&!!G.attributes.uv&&(Ge||ge),fog:!!O,useFog:B.fog===!0,fogExp2:!!O&&O.isFogExp2,flatShading:B.flatShading===!0&&B.wireframe===!1,sizeAttenuation:B.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:oe,skinning:P.isSkinnedMesh===!0,morphTargets:G.morphAttributes.position!==void 0,morphNormals:G.morphAttributes.normal!==void 0,morphColors:G.morphAttributes.color!==void 0,morphTargetsCount:he,morphTextureStride:ue,numDirLights:x.directional.length,numPointLights:x.point.length,numSpotLights:x.spot.length,numSpotLightMaps:x.spotLightMap.length,numRectAreaLights:x.rectArea.length,numHemiLights:x.hemi.length,numDirLightShadows:x.directionalShadowMap.length,numPointLightShadows:x.pointShadowMap.length,numSpotLightShadows:x.spotShadowMap.length,numSpotLightShadowsWithMaps:x.numSpotLightShadowsWithMaps,numLightProbes:x.numLightProbes,numClippingPlanes:r.numPlanes,numClipIntersection:r.numIntersection,dithering:B.dithering,shadowMapEnabled:n.shadowMap.enabled&&D.length>0,shadowMapType:n.shadowMap.type,toneMapping:Re,decodeVideoTexture:Ge&&B.map.isVideoTexture===!0&&qe.getTransfer(B.map.colorSpace)===Je,decodeVideoTextureEmissive:Ee&&B.emissiveMap.isVideoTexture===!0&&qe.getTransfer(B.emissiveMap.colorSpace)===Je,premultipliedAlpha:B.premultipliedAlpha,doubleSided:B.side===ii,flipSided:B.side===Bt,useDepthPacking:B.depthPacking>=0,depthPacking:B.depthPacking||0,index0AttributeName:B.index0AttributeName,extensionClipCullDistance:Ie&&B.extensions.clipCullDistance===!0&&i.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Ie&&B.extensions.multiDraw===!0||me)&&i.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:i.has("KHR_parallel_shader_compile"),customProgramCacheKey:B.customProgramCacheKey()};return $e.vertexUv1s=c.has(1),$e.vertexUv2s=c.has(2),$e.vertexUv3s=c.has(3),c.clear(),$e}function h(B){let x=[];if(B.shaderID?x.push(B.shaderID):(x.push(B.customVertexShaderID),x.push(B.customFragmentShaderID)),B.defines!==void 0)for(let D in B.defines)x.push(D),x.push(B.defines[D]);return B.isRawShaderMaterial===!1&&(I(x,B),E(x,B),x.push(n.outputColorSpace)),x.push(B.customProgramCacheKey),x.join()}function I(B,x){B.push(x.precision),B.push(x.outputColorSpace),B.push(x.envMapMode),B.push(x.envMapCubeUVHeight),B.push(x.mapUv),B.push(x.alphaMapUv),B.push(x.lightMapUv),B.push(x.aoMapUv),B.push(x.bumpMapUv),B.push(x.normalMapUv),B.push(x.displacementMapUv),B.push(x.emissiveMapUv),B.push(x.metalnessMapUv),B.push(x.roughnessMapUv),B.push(x.anisotropyMapUv),B.push(x.clearcoatMapUv),B.push(x.clearcoatNormalMapUv),B.push(x.clearcoatRoughnessMapUv),B.push(x.iridescenceMapUv),B.push(x.iridescenceThicknessMapUv),B.push(x.sheenColorMapUv),B.push(x.sheenRoughnessMapUv),B.push(x.specularMapUv),B.push(x.specularColorMapUv),B.push(x.specularIntensityMapUv),B.push(x.transmissionMapUv),B.push(x.thicknessMapUv),B.push(x.combine),B.push(x.fogExp2),B.push(x.sizeAttenuation),B.push(x.morphTargetsCount),B.push(x.morphAttributeCount),B.push(x.numDirLights),B.push(x.numPointLights),B.push(x.numSpotLights),B.push(x.numSpotLightMaps),B.push(x.numHemiLights),B.push(x.numRectAreaLights),B.push(x.numDirLightShadows),B.push(x.numPointLightShadows),B.push(x.numSpotLightShadows),B.push(x.numSpotLightShadowsWithMaps),B.push(x.numLightProbes),B.push(x.shadowMapType),B.push(x.toneMapping),B.push(x.numClippingPlanes),B.push(x.numClipIntersection),B.push(x.depthPacking)}function E(B,x){A.disableAll(),x.supportsVertexTextures&&A.enable(0),x.instancing&&A.enable(1),x.instancingColor&&A.enable(2),x.instancingMorph&&A.enable(3),x.matcap&&A.enable(4),x.envMap&&A.enable(5),x.normalMapObjectSpace&&A.enable(6),x.normalMapTangentSpace&&A.enable(7),x.clearcoat&&A.enable(8),x.iridescence&&A.enable(9),x.alphaTest&&A.enable(10),x.vertexColors&&A.enable(11),x.vertexAlphas&&A.enable(12),x.vertexUv1s&&A.enable(13),x.vertexUv2s&&A.enable(14),x.vertexUv3s&&A.enable(15),x.vertexTangents&&A.enable(16),x.anisotropy&&A.enable(17),x.alphaHash&&A.enable(18),x.batching&&A.enable(19),x.dispersion&&A.enable(20),x.batchingColor&&A.enable(21),x.gradientMap&&A.enable(22),B.push(A.mask),A.disableAll(),x.fog&&A.enable(0),x.useFog&&A.enable(1),x.flatShading&&A.enable(2),x.logarithmicDepthBuffer&&A.enable(3),x.reversedDepthBuffer&&A.enable(4),x.skinning&&A.enable(5),x.morphTargets&&A.enable(6),x.morphNormals&&A.enable(7),x.morphColors&&A.enable(8),x.premultipliedAlpha&&A.enable(9),x.shadowMapEnabled&&A.enable(10),x.doubleSided&&A.enable(11),x.flipSided&&A.enable(12),x.useDepthPacking&&A.enable(13),x.dithering&&A.enable(14),x.transmission&&A.enable(15),x.sheen&&A.enable(16),x.opaque&&A.enable(17),x.pointsUvs&&A.enable(18),x.decodeVideoTexture&&A.enable(19),x.decodeVideoTextureEmissive&&A.enable(20),x.alphaToCoverage&&A.enable(21),B.push(A.mask)}function b(B){let x=f[B.type],D;if(x){let T=ai[x];D=Rc.clone(T.uniforms)}else D=B.uniforms;return D}function C(B,x){let D;for(let T=0,P=l.length;T<P;T++){let O=l[T];if(O.cacheKey===x){D=O,++D.usedTimes;break}}return D===void 0&&(D=new Tg(n,x,B,s),l.push(D)),D}function M(B){if(--B.usedTimes===0){let x=l.indexOf(B);l[x]=l[l.length-1],l.pop(),B.destroy()}}function v(B){o.remove(B)}function w(){o.dispose()}return{getParameters:g,getProgramCacheKey:h,getUniforms:b,acquireProgram:C,releaseProgram:M,releaseShaderCache:v,programs:l,dispose:w}}function Ug(){let n=new WeakMap;function e(r){return n.has(r)}function t(r){let A=n.get(r);return A===void 0&&(A={},n.set(r,A)),A}function i(r){n.delete(r)}function a(r,A,o){n.get(r)[A]=o}function s(){n=new WeakMap}return{has:e,get:t,remove:i,update:a,dispose:s}}function Ng(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.material.id!==e.material.id?n.material.id-e.material.id:n.z!==e.z?n.z-e.z:n.id-e.id}function th(n,e){return n.groupOrder!==e.groupOrder?n.groupOrder-e.groupOrder:n.renderOrder!==e.renderOrder?n.renderOrder-e.renderOrder:n.z!==e.z?e.z-n.z:n.id-e.id}function ih(){let n=[],e=0,t=[],i=[],a=[];function s(){e=0,t.length=0,i.length=0,a.length=0}function r(d,m,u,f,p,g){let h=n[e];return h===void 0?(h={id:d.id,object:d,geometry:m,material:u,groupOrder:f,renderOrder:d.renderOrder,z:p,group:g},n[e]=h):(h.id=d.id,h.object=d,h.geometry=m,h.material=u,h.groupOrder=f,h.renderOrder=d.renderOrder,h.z=p,h.group=g),e++,h}function A(d,m,u,f,p,g){let h=r(d,m,u,f,p,g);u.transmission>0?i.push(h):u.transparent===!0?a.push(h):t.push(h)}function o(d,m,u,f,p,g){let h=r(d,m,u,f,p,g);u.transmission>0?i.unshift(h):u.transparent===!0?a.unshift(h):t.unshift(h)}function c(d,m){t.length>1&&t.sort(d||Ng),i.length>1&&i.sort(m||th),a.length>1&&a.sort(m||th)}function l(){for(let d=e,m=n.length;d<m;d++){let u=n[d];if(u.id===null)break;u.id=null,u.object=null,u.geometry=null,u.material=null,u.group=null}}return{opaque:t,transmissive:i,transparent:a,init:s,push:A,unshift:o,finish:l,sort:c}}function Pg(){let n=new WeakMap;function e(i,a){let s=n.get(i),r;return s===void 0?(r=new ih,n.set(i,[r])):a>=s.length?(r=new ih,s.push(r)):r=s[a],r}function t(){n=new WeakMap}return{get:e,dispose:t}}function kg(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new F,color:new Le};break;case"SpotLight":t={position:new F,direction:new F,color:new Le,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new F,color:new Le,distance:0,decay:0};break;case"HemisphereLight":t={direction:new F,skyColor:new Le,groundColor:new Le};break;case"RectAreaLight":t={color:new Le,position:new F,halfWidth:new F,halfHeight:new F};break}return n[e.id]=t,t}}}function Lg(){let n={};return{get:function(e){if(n[e.id]!==void 0)return n[e.id];let t;switch(e.type){case"DirectionalLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ze};break;case"SpotLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ze};break;case"PointLight":t={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ze,shadowCameraNear:1,shadowCameraFar:1e3};break}return n[e.id]=t,t}}}var Og=0;function Gg(n,e){return(e.castShadow?2:0)-(n.castShadow?2:0)+(e.map?1:0)-(n.map?1:0)}function Hg(n){let e=new kg,t=Lg(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let c=0;c<9;c++)i.probe.push(new F);let a=new F,s=new je,r=new je;function A(c){let l=0,d=0,m=0;for(let B=0;B<9;B++)i.probe[B].set(0,0,0);let u=0,f=0,p=0,g=0,h=0,I=0,E=0,b=0,C=0,M=0,v=0;c.sort(Gg);for(let B=0,x=c.length;B<x;B++){let D=c[B],T=D.color,P=D.intensity,O=D.distance,G=D.shadow&&D.shadow.map?D.shadow.map.texture:null;if(D.isAmbientLight)l+=T.r*P,d+=T.g*P,m+=T.b*P;else if(D.isLightProbe){for(let k=0;k<9;k++)i.probe[k].addScaledVector(D.sh.coefficients[k],P);v++}else if(D.isDirectionalLight){let k=e.get(D);if(k.color.copy(D.color).multiplyScalar(D.intensity),D.castShadow){let J=D.shadow,H=t.get(D);H.shadowIntensity=J.intensity,H.shadowBias=J.bias,H.shadowNormalBias=J.normalBias,H.shadowRadius=J.radius,H.shadowMapSize=J.mapSize,i.directionalShadow[u]=H,i.directionalShadowMap[u]=G,i.directionalShadowMatrix[u]=D.shadow.matrix,I++}i.directional[u]=k,u++}else if(D.isSpotLight){let k=e.get(D);k.position.setFromMatrixPosition(D.matrixWorld),k.color.copy(T).multiplyScalar(P),k.distance=O,k.coneCos=Math.cos(D.angle),k.penumbraCos=Math.cos(D.angle*(1-D.penumbra)),k.decay=D.decay,i.spot[p]=k;let J=D.shadow;if(D.map&&(i.spotLightMap[C]=D.map,C++,J.updateMatrices(D),D.castShadow&&M++),i.spotLightMatrix[p]=J.matrix,D.castShadow){let H=t.get(D);H.shadowIntensity=J.intensity,H.shadowBias=J.bias,H.shadowNormalBias=J.normalBias,H.shadowRadius=J.radius,H.shadowMapSize=J.mapSize,i.spotShadow[p]=H,i.spotShadowMap[p]=G,b++}p++}else if(D.isRectAreaLight){let k=e.get(D);k.color.copy(T).multiplyScalar(P),k.halfWidth.set(D.width*.5,0,0),k.halfHeight.set(0,D.height*.5,0),i.rectArea[g]=k,g++}else if(D.isPointLight){let k=e.get(D);if(k.color.copy(D.color).multiplyScalar(D.intensity),k.distance=D.distance,k.decay=D.decay,D.castShadow){let J=D.shadow,H=t.get(D);H.shadowIntensity=J.intensity,H.shadowBias=J.bias,H.shadowNormalBias=J.normalBias,H.shadowRadius=J.radius,H.shadowMapSize=J.mapSize,H.shadowCameraNear=J.camera.near,H.shadowCameraFar=J.camera.far,i.pointShadow[f]=H,i.pointShadowMap[f]=G,i.pointShadowMatrix[f]=D.shadow.matrix,E++}i.point[f]=k,f++}else if(D.isHemisphereLight){let k=e.get(D);k.skyColor.copy(D.color).multiplyScalar(P),k.groundColor.copy(D.groundColor).multiplyScalar(P),i.hemi[h]=k,h++}}g>0&&(n.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=re.LTC_FLOAT_1,i.rectAreaLTC2=re.LTC_FLOAT_2):(i.rectAreaLTC1=re.LTC_HALF_1,i.rectAreaLTC2=re.LTC_HALF_2)),i.ambient[0]=l,i.ambient[1]=d,i.ambient[2]=m;let w=i.hash;(w.directionalLength!==u||w.pointLength!==f||w.spotLength!==p||w.rectAreaLength!==g||w.hemiLength!==h||w.numDirectionalShadows!==I||w.numPointShadows!==E||w.numSpotShadows!==b||w.numSpotMaps!==C||w.numLightProbes!==v)&&(i.directional.length=u,i.spot.length=p,i.rectArea.length=g,i.point.length=f,i.hemi.length=h,i.directionalShadow.length=I,i.directionalShadowMap.length=I,i.pointShadow.length=E,i.pointShadowMap.length=E,i.spotShadow.length=b,i.spotShadowMap.length=b,i.directionalShadowMatrix.length=I,i.pointShadowMatrix.length=E,i.spotLightMatrix.length=b+C-M,i.spotLightMap.length=C,i.numSpotLightShadowsWithMaps=M,i.numLightProbes=v,w.directionalLength=u,w.pointLength=f,w.spotLength=p,w.rectAreaLength=g,w.hemiLength=h,w.numDirectionalShadows=I,w.numPointShadows=E,w.numSpotShadows=b,w.numSpotMaps=C,w.numLightProbes=v,i.version=Og++)}function o(c,l){let d=0,m=0,u=0,f=0,p=0,g=l.matrixWorldInverse;for(let h=0,I=c.length;h<I;h++){let E=c[h];if(E.isDirectionalLight){let b=i.directional[d];b.direction.setFromMatrixPosition(E.matrixWorld),a.setFromMatrixPosition(E.target.matrixWorld),b.direction.sub(a),b.direction.transformDirection(g),d++}else if(E.isSpotLight){let b=i.spot[u];b.position.setFromMatrixPosition(E.matrixWorld),b.position.applyMatrix4(g),b.direction.setFromMatrixPosition(E.matrixWorld),a.setFromMatrixPosition(E.target.matrixWorld),b.direction.sub(a),b.direction.transformDirection(g),u++}else if(E.isRectAreaLight){let b=i.rectArea[f];b.position.setFromMatrixPosition(E.matrixWorld),b.position.applyMatrix4(g),r.identity(),s.copy(E.matrixWorld),s.premultiply(g),r.extractRotation(s),b.halfWidth.set(E.width*.5,0,0),b.halfHeight.set(0,E.height*.5,0),b.halfWidth.applyMatrix4(r),b.halfHeight.applyMatrix4(r),f++}else if(E.isPointLight){let b=i.point[m];b.position.setFromMatrixPosition(E.matrixWorld),b.position.applyMatrix4(g),m++}else if(E.isHemisphereLight){let b=i.hemi[p];b.direction.setFromMatrixPosition(E.matrixWorld),b.direction.transformDirection(g),p++}}}return{setup:A,setupView:o,state:i}}function nh(n){let e=new Hg(n),t=[],i=[];function a(l){c.camera=l,t.length=0,i.length=0}function s(l){t.push(l)}function r(l){i.push(l)}function A(){e.setup(t)}function o(l){e.setupView(t,l)}let c={lightsArray:t,shadowsArray:i,camera:null,lights:e,transmissionRenderTarget:{}};return{init:a,state:c,setupLights:A,setupLightsView:o,pushLight:s,pushShadow:r}}function zg(n){let e=new WeakMap;function t(a,s=0){let r=e.get(a),A;return r===void 0?(A=new nh(n),e.set(a,[A])):s>=r.length?(A=new nh(n),r.push(A)):A=r[s],A}function i(){e=new WeakMap}return{get:t,dispose:i}}var Vg=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,qg=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function jg(n,e,t){let i=new yn,a=new ze,s=new ze,r=new rt,A=new es({depthPacking:Cc}),o=new ts,c={},l=t.maxTextureSize,d={[di]:Bt,[Bt]:di,[ii]:ii},m=new jt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ze},radius:{value:4}},vertexShader:Vg,fragmentShader:qg}),u=m.clone();u.defines.HORIZONTAL_PASS=1;let f=new bt;f.setAttribute("position",new Qt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let p=new Pt(f,m),g=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=uA;let h=this.type;this.render=function(M,v,w){if(g.enabled===!1||g.autoUpdate===!1&&g.needsUpdate===!1||M.length===0)return;let B=n.getRenderTarget(),x=n.getActiveCubeFace(),D=n.getActiveMipmapLevel(),T=n.state;T.setBlending(ui),T.buffers.depth.getReversed()===!0?T.buffers.color.setClear(0,0,0,0):T.buffers.color.setClear(1,1,1,1),T.buffers.depth.setTest(!0),T.setScissorTest(!1);let P=h!==ti&&this.type===ti,O=h===ti&&this.type!==ti;for(let G=0,k=M.length;G<k;G++){let J=M[G],H=J.shadow;if(H===void 0){console.warn("THREE.WebGLShadowMap:",J,"has no shadow.");continue}if(H.autoUpdate===!1&&H.needsUpdate===!1)continue;a.copy(H.mapSize);let X=H.getFrameExtents();if(a.multiply(X),s.copy(H.mapSize),(a.x>l||a.y>l)&&(a.x>l&&(s.x=Math.floor(l/X.x),a.x=s.x*X.x,H.mapSize.x=s.x),a.y>l&&(s.y=Math.floor(l/X.y),a.y=s.y*X.y,H.mapSize.y=s.y)),H.map===null||P===!0||O===!0){let he=this.type!==ti?{minFilter:Nt,magFilter:Nt}:{};H.map!==null&&H.map.dispose(),H.map=new $t(a.x,a.y,he),H.map.texture.name=J.name+".shadowMap",H.camera.updateProjectionMatrix()}n.setRenderTarget(H.map),n.clear();let ne=H.getViewportCount();for(let he=0;he<ne;he++){let ue=H.getViewport(he);r.set(s.x*ue.x,s.y*ue.y,s.x*ue.z,s.y*ue.w),T.viewport(r),H.updateMatrices(J,he),i=H.getFrustum(),b(v,w,H.camera,J,this.type)}H.isPointLightShadow!==!0&&this.type===ti&&I(H,w),H.needsUpdate=!1}h=this.type,g.needsUpdate=!1,n.setRenderTarget(B,x,D)};function I(M,v){let w=e.update(p);m.defines.VSM_SAMPLES!==M.blurSamples&&(m.defines.VSM_SAMPLES=M.blurSamples,u.defines.VSM_SAMPLES=M.blurSamples,m.needsUpdate=!0,u.needsUpdate=!0),M.mapPass===null&&(M.mapPass=new $t(a.x,a.y)),m.uniforms.shadow_pass.value=M.map.texture,m.uniforms.resolution.value=M.mapSize,m.uniforms.radius.value=M.radius,n.setRenderTarget(M.mapPass),n.clear(),n.renderBufferDirect(v,null,w,m,p,null),u.uniforms.shadow_pass.value=M.mapPass.texture,u.uniforms.resolution.value=M.mapSize,u.uniforms.radius.value=M.radius,n.setRenderTarget(M.map),n.clear(),n.renderBufferDirect(v,null,w,u,p,null)}function E(M,v,w,B){let x=null,D=w.isPointLight===!0?M.customDistanceMaterial:M.customDepthMaterial;if(D!==void 0)x=D;else if(x=w.isPointLight===!0?o:A,n.localClippingEnabled&&v.clipShadows===!0&&Array.isArray(v.clippingPlanes)&&v.clippingPlanes.length!==0||v.displacementMap&&v.displacementScale!==0||v.alphaMap&&v.alphaTest>0||v.map&&v.alphaTest>0||v.alphaToCoverage===!0){let T=x.uuid,P=v.uuid,O=c[T];O===void 0&&(O={},c[T]=O);let G=O[P];G===void 0&&(G=x.clone(),O[P]=G,v.addEventListener("dispose",C)),x=G}if(x.visible=v.visible,x.wireframe=v.wireframe,B===ti?x.side=v.shadowSide!==null?v.shadowSide:v.side:x.side=v.shadowSide!==null?v.shadowSide:d[v.side],x.alphaMap=v.alphaMap,x.alphaTest=v.alphaToCoverage===!0?.5:v.alphaTest,x.map=v.map,x.clipShadows=v.clipShadows,x.clippingPlanes=v.clippingPlanes,x.clipIntersection=v.clipIntersection,x.displacementMap=v.displacementMap,x.displacementScale=v.displacementScale,x.displacementBias=v.displacementBias,x.wireframeLinewidth=v.wireframeLinewidth,x.linewidth=v.linewidth,w.isPointLight===!0&&x.isMeshDistanceMaterial===!0){let T=n.properties.get(x);T.light=w}return x}function b(M,v,w,B,x){if(M.visible===!1)return;if(M.layers.test(v.layers)&&(M.isMesh||M.isLine||M.isPoints)&&(M.castShadow||M.receiveShadow&&x===ti)&&(!M.frustumCulled||i.intersectsObject(M))){M.modelViewMatrix.multiplyMatrices(w.matrixWorldInverse,M.matrixWorld);let P=e.update(M),O=M.material;if(Array.isArray(O)){let G=P.groups;for(let k=0,J=G.length;k<J;k++){let H=G[k],X=O[H.materialIndex];if(X&&X.visible){let ne=E(M,X,B,x);M.onBeforeShadow(n,M,v,w,P,ne,H),n.renderBufferDirect(w,null,P,ne,M,H),M.onAfterShadow(n,M,v,w,P,ne,H)}}}else if(O.visible){let G=E(M,O,B,x);M.onBeforeShadow(n,M,v,w,P,G,null),n.renderBufferDirect(w,null,P,G,M,null),M.onAfterShadow(n,M,v,w,P,G,null)}}let T=M.children;for(let P=0,O=T.length;P<O;P++)b(T[P],v,w,B,x)}function C(M){M.target.removeEventListener("dispose",C);for(let w in c){let B=c[w],x=M.target.uuid;x in B&&(B[x].dispose(),delete B[x])}}}var Wg={[ds]:fs,[us]:ms,[gs]:Is,[Hi]:ps,[fs]:ds,[ms]:us,[Is]:gs,[ps]:Hi};function Kg(n,e){function t(){let R=!1,ie=new rt,se=null,ge=new rt(0,0,0,0);return{setMask:function($){se!==$&&!R&&(n.colorMask($,$,$,$),se=$)},setLocked:function($){R=$},setClear:function($,Y,Ie,Re,$e){$e===!0&&($*=Re,Y*=Re,Ie*=Re),ie.set($,Y,Ie,Re),ge.equals(ie)===!1&&(n.clearColor($,Y,Ie,Re),ge.copy(ie))},reset:function(){R=!1,se=null,ge.set(-1,0,0,0)}}}function i(){let R=!1,ie=!1,se=null,ge=null,$=null;return{setReversed:function(Y){if(ie!==Y){let Ie=e.get("EXT_clip_control");Y?Ie.clipControlEXT(Ie.LOWER_LEFT_EXT,Ie.ZERO_TO_ONE_EXT):Ie.clipControlEXT(Ie.LOWER_LEFT_EXT,Ie.NEGATIVE_ONE_TO_ONE_EXT),ie=Y;let Re=$;$=null,this.setClear(Re)}},getReversed:function(){return ie},setTest:function(Y){Y?K(n.DEPTH_TEST):oe(n.DEPTH_TEST)},setMask:function(Y){se!==Y&&!R&&(n.depthMask(Y),se=Y)},setFunc:function(Y){if(ie&&(Y=Wg[Y]),ge!==Y){switch(Y){case ds:n.depthFunc(n.NEVER);break;case fs:n.depthFunc(n.ALWAYS);break;case us:n.depthFunc(n.LESS);break;case Hi:n.depthFunc(n.LEQUAL);break;case gs:n.depthFunc(n.EQUAL);break;case ps:n.depthFunc(n.GEQUAL);break;case ms:n.depthFunc(n.GREATER);break;case Is:n.depthFunc(n.NOTEQUAL);break;default:n.depthFunc(n.LEQUAL)}ge=Y}},setLocked:function(Y){R=Y},setClear:function(Y){$!==Y&&(ie&&(Y=1-Y),n.clearDepth(Y),$=Y)},reset:function(){R=!1,se=null,ge=null,$=null,ie=!1}}}function a(){let R=!1,ie=null,se=null,ge=null,$=null,Y=null,Ie=null,Re=null,$e=null;return{setTest:function(Ke){R||(Ke?K(n.STENCIL_TEST):oe(n.STENCIL_TEST))},setMask:function(Ke){ie!==Ke&&!R&&(n.stencilMask(Ke),ie=Ke)},setFunc:function(Ke,si,Yt){(se!==Ke||ge!==si||$!==Yt)&&(n.stencilFunc(Ke,si,Yt),se=Ke,ge=si,$=Yt)},setOp:function(Ke,si,Yt){(Y!==Ke||Ie!==si||Re!==Yt)&&(n.stencilOp(Ke,si,Yt),Y=Ke,Ie=si,Re=Yt)},setLocked:function(Ke){R=Ke},setClear:function(Ke){$e!==Ke&&(n.clearStencil(Ke),$e=Ke)},reset:function(){R=!1,ie=null,se=null,ge=null,$=null,Y=null,Ie=null,Re=null,$e=null}}}let s=new t,r=new i,A=new a,o=new WeakMap,c=new WeakMap,l={},d={},m=new WeakMap,u=[],f=null,p=!1,g=null,h=null,I=null,E=null,b=null,C=null,M=null,v=new Le(0,0,0),w=0,B=!1,x=null,D=null,T=null,P=null,O=null,G=n.getParameter(n.MAX_COMBINED_TEXTURE_IMAGE_UNITS),k=!1,J=0,H=n.getParameter(n.VERSION);H.indexOf("WebGL")!==-1?(J=parseFloat(/^WebGL (\d)/.exec(H)[1]),k=J>=1):H.indexOf("OpenGL ES")!==-1&&(J=parseFloat(/^OpenGL ES (\d)/.exec(H)[1]),k=J>=2);let X=null,ne={},he=n.getParameter(n.SCISSOR_BOX),ue=n.getParameter(n.VIEWPORT),Ne=new rt().fromArray(he),Se=new rt().fromArray(ue);function fe(R,ie,se,ge){let $=new Uint8Array(4),Y=n.createTexture();n.bindTexture(R,Y),n.texParameteri(R,n.TEXTURE_MIN_FILTER,n.NEAREST),n.texParameteri(R,n.TEXTURE_MAG_FILTER,n.NEAREST);for(let Ie=0;Ie<se;Ie++)R===n.TEXTURE_3D||R===n.TEXTURE_2D_ARRAY?n.texImage3D(ie,0,n.RGBA,1,1,ge,0,n.RGBA,n.UNSIGNED_BYTE,$):n.texImage2D(ie+Ie,0,n.RGBA,1,1,0,n.RGBA,n.UNSIGNED_BYTE,$);return Y}let q={};q[n.TEXTURE_2D]=fe(n.TEXTURE_2D,n.TEXTURE_2D,1),q[n.TEXTURE_CUBE_MAP]=fe(n.TEXTURE_CUBE_MAP,n.TEXTURE_CUBE_MAP_POSITIVE_X,6),q[n.TEXTURE_2D_ARRAY]=fe(n.TEXTURE_2D_ARRAY,n.TEXTURE_2D_ARRAY,1,1),q[n.TEXTURE_3D]=fe(n.TEXTURE_3D,n.TEXTURE_3D,1,1),s.setClear(0,0,0,1),r.setClear(1),A.setClear(0),K(n.DEPTH_TEST),r.setFunc(Hi),Qe(!1),be(fA),K(n.CULL_FACE),it(ui);function K(R){l[R]!==!0&&(n.enable(R),l[R]=!0)}function oe(R){l[R]!==!1&&(n.disable(R),l[R]=!1)}function Me(R,ie){return d[R]!==ie?(n.bindFramebuffer(R,ie),d[R]=ie,R===n.DRAW_FRAMEBUFFER&&(d[n.FRAMEBUFFER]=ie),R===n.FRAMEBUFFER&&(d[n.DRAW_FRAMEBUFFER]=ie),!0):!1}function me(R,ie){let se=u,ge=!1;if(R){se=m.get(ie),se===void 0&&(se=[],m.set(ie,se));let $=R.textures;if(se.length!==$.length||se[0]!==n.COLOR_ATTACHMENT0){for(let Y=0,Ie=$.length;Y<Ie;Y++)se[Y]=n.COLOR_ATTACHMENT0+Y;se.length=$.length,ge=!0}}else se[0]!==n.BACK&&(se[0]=n.BACK,ge=!0);ge&&n.drawBuffers(se)}function Ge(R){return f!==R?(n.useProgram(R),f=R,!0):!1}let gt={[Mi]:n.FUNC_ADD,[Wo]:n.FUNC_SUBTRACT,[Ko]:n.FUNC_REVERSE_SUBTRACT};gt[Jo]=n.MIN,gt[Yo]=n.MAX;let Q={[Xo]:n.ZERO,[Zo]:n.ONE,[$o]:n.SRC_COLOR,[ka]:n.SRC_ALPHA,[sc]:n.SRC_ALPHA_SATURATE,[nc]:n.DST_COLOR,[tc]:n.DST_ALPHA,[ec]:n.ONE_MINUS_SRC_COLOR,[La]:n.ONE_MINUS_SRC_ALPHA,[ac]:n.ONE_MINUS_DST_COLOR,[ic]:n.ONE_MINUS_DST_ALPHA,[rc]:n.CONSTANT_COLOR,[Ac]:n.ONE_MINUS_CONSTANT_COLOR,[oc]:n.CONSTANT_ALPHA,[cc]:n.ONE_MINUS_CONSTANT_ALPHA};function it(R,ie,se,ge,$,Y,Ie,Re,$e,Ke){if(R===ui){p===!0&&(oe(n.BLEND),p=!1);return}if(p===!1&&(K(n.BLEND),p=!0),R!==jo){if(R!==g||Ke!==B){if((h!==Mi||b!==Mi)&&(n.blendEquation(n.FUNC_ADD),h=Mi,b=Mi),Ke)switch(R){case Gi:n.blendFuncSeparate(n.ONE,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case gA:n.blendFunc(n.ONE,n.ONE);break;case pA:n.blendFuncSeparate(n.ZERO,n.ONE_MINUS_SRC_COLOR,n.ZERO,n.ONE);break;case mA:n.blendFuncSeparate(n.DST_COLOR,n.ONE_MINUS_SRC_ALPHA,n.ZERO,n.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",R);break}else switch(R){case Gi:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE_MINUS_SRC_ALPHA,n.ONE,n.ONE_MINUS_SRC_ALPHA);break;case gA:n.blendFuncSeparate(n.SRC_ALPHA,n.ONE,n.ONE,n.ONE);break;case pA:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case mA:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",R);break}I=null,E=null,C=null,M=null,v.set(0,0,0),w=0,g=R,B=Ke}return}$=$||ie,Y=Y||se,Ie=Ie||ge,(ie!==h||$!==b)&&(n.blendEquationSeparate(gt[ie],gt[$]),h=ie,b=$),(se!==I||ge!==E||Y!==C||Ie!==M)&&(n.blendFuncSeparate(Q[se],Q[ge],Q[Y],Q[Ie]),I=se,E=ge,C=Y,M=Ie),(Re.equals(v)===!1||$e!==w)&&(n.blendColor(Re.r,Re.g,Re.b,$e),v.copy(Re),w=$e),g=R,B=!1}function Fe(R,ie){R.side===ii?oe(n.CULL_FACE):K(n.CULL_FACE);let se=R.side===Bt;ie&&(se=!se),Qe(se),R.blending===Gi&&R.transparent===!1?it(ui):it(R.blending,R.blendEquation,R.blendSrc,R.blendDst,R.blendEquationAlpha,R.blendSrcAlpha,R.blendDstAlpha,R.blendColor,R.blendAlpha,R.premultipliedAlpha),r.setFunc(R.depthFunc),r.setTest(R.depthTest),r.setMask(R.depthWrite),s.setMask(R.colorWrite);let ge=R.stencilWrite;A.setTest(ge),ge&&(A.setMask(R.stencilWriteMask),A.setFunc(R.stencilFunc,R.stencilRef,R.stencilFuncMask),A.setOp(R.stencilFail,R.stencilZFail,R.stencilZPass)),Ee(R.polygonOffset,R.polygonOffsetFactor,R.polygonOffsetUnits),R.alphaToCoverage===!0?K(n.SAMPLE_ALPHA_TO_COVERAGE):oe(n.SAMPLE_ALPHA_TO_COVERAGE)}function Qe(R){x!==R&&(R?n.frontFace(n.CW):n.frontFace(n.CCW),x=R)}function be(R){R!==zo?(K(n.CULL_FACE),R!==D&&(R===fA?n.cullFace(n.BACK):R===Vo?n.cullFace(n.FRONT):n.cullFace(n.FRONT_AND_BACK))):oe(n.CULL_FACE),D=R}function nt(R){R!==T&&(k&&n.lineWidth(R),T=R)}function Ee(R,ie,se){R?(K(n.POLYGON_OFFSET_FILL),(P!==ie||O!==se)&&(n.polygonOffset(ie,se),P=ie,O=se)):oe(n.POLYGON_OFFSET_FILL)}function ke(R){R?K(n.SCISSOR_TEST):oe(n.SCISSOR_TEST)}function dt(R){R===void 0&&(R=n.TEXTURE0+G-1),X!==R&&(n.activeTexture(R),X=R)}function ot(R,ie,se){se===void 0&&(X===null?se=n.TEXTURE0+G-1:se=X);let ge=ne[se];ge===void 0&&(ge={type:void 0,texture:void 0},ne[se]=ge),(ge.type!==R||ge.texture!==ie)&&(X!==se&&(n.activeTexture(se),X=se),n.bindTexture(R,ie||q[R]),ge.type=R,ge.texture=ie)}function _(){let R=ne[X];R!==void 0&&R.type!==void 0&&(n.bindTexture(R.type,null),R.type=void 0,R.texture=void 0)}function y(){try{n.compressedTexImage2D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function L(){try{n.compressedTexImage3D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function W(){try{n.texSubImage2D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function Z(){try{n.texSubImage3D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function j(){try{n.compressedTexSubImage2D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function xe(){try{n.compressedTexSubImage3D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function ae(){try{n.texStorage2D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function Ce(){try{n.texStorage3D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function ye(){try{n.texImage2D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function te(){try{n.texImage3D(...arguments)}catch(R){console.error("THREE.WebGLState:",R)}}function le(R){Ne.equals(R)===!1&&(n.scissor(R.x,R.y,R.z,R.w),Ne.copy(R))}function De(R){Se.equals(R)===!1&&(n.viewport(R.x,R.y,R.z,R.w),Se.copy(R))}function Be(R,ie){let se=c.get(ie);se===void 0&&(se=new WeakMap,c.set(ie,se));let ge=se.get(R);ge===void 0&&(ge=n.getUniformBlockIndex(ie,R.name),se.set(R,ge))}function Ae(R,ie){let ge=c.get(ie).get(R);o.get(ie)!==ge&&(n.uniformBlockBinding(ie,ge,R.__bindingPointIndex),o.set(ie,ge))}function Pe(){n.disable(n.BLEND),n.disable(n.CULL_FACE),n.disable(n.DEPTH_TEST),n.disable(n.POLYGON_OFFSET_FILL),n.disable(n.SCISSOR_TEST),n.disable(n.STENCIL_TEST),n.disable(n.SAMPLE_ALPHA_TO_COVERAGE),n.blendEquation(n.FUNC_ADD),n.blendFunc(n.ONE,n.ZERO),n.blendFuncSeparate(n.ONE,n.ZERO,n.ONE,n.ZERO),n.blendColor(0,0,0,0),n.colorMask(!0,!0,!0,!0),n.clearColor(0,0,0,0),n.depthMask(!0),n.depthFunc(n.LESS),r.setReversed(!1),n.clearDepth(1),n.stencilMask(4294967295),n.stencilFunc(n.ALWAYS,0,4294967295),n.stencilOp(n.KEEP,n.KEEP,n.KEEP),n.clearStencil(0),n.cullFace(n.BACK),n.frontFace(n.CCW),n.polygonOffset(0,0),n.activeTexture(n.TEXTURE0),n.bindFramebuffer(n.FRAMEBUFFER,null),n.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),n.bindFramebuffer(n.READ_FRAMEBUFFER,null),n.useProgram(null),n.lineWidth(1),n.scissor(0,0,n.canvas.width,n.canvas.height),n.viewport(0,0,n.canvas.width,n.canvas.height),l={},X=null,ne={},d={},m=new WeakMap,u=[],f=null,p=!1,g=null,h=null,I=null,E=null,b=null,C=null,M=null,v=new Le(0,0,0),w=0,B=!1,x=null,D=null,T=null,P=null,O=null,Ne.set(0,0,n.canvas.width,n.canvas.height),Se.set(0,0,n.canvas.width,n.canvas.height),s.reset(),r.reset(),A.reset()}return{buffers:{color:s,depth:r,stencil:A},enable:K,disable:oe,bindFramebuffer:Me,drawBuffers:me,useProgram:Ge,setBlending:it,setMaterial:Fe,setFlipSided:Qe,setCullFace:be,setLineWidth:nt,setPolygonOffset:Ee,setScissorTest:ke,activeTexture:dt,bindTexture:ot,unbindTexture:_,compressedTexImage2D:y,compressedTexImage3D:L,texImage2D:ye,texImage3D:te,updateUBOMapping:Be,uniformBlockBinding:Ae,texStorage2D:ae,texStorage3D:Ce,texSubImage2D:W,texSubImage3D:Z,compressedTexSubImage2D:j,compressedTexSubImage3D:xe,scissor:le,viewport:De,reset:Pe}}function Jg(n,e,t,i,a,s,r){let A=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,o=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),c=new ze,l=new WeakMap,d,m=new WeakMap,u=!1;try{u=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(_,y){return u?new OffscreenCanvas(_,y):zn("canvas")}function p(_,y,L){let W=1,Z=ot(_);if((Z.width>L||Z.height>L)&&(W=L/Math.max(Z.width,Z.height)),W<1)if(typeof HTMLImageElement<"u"&&_ instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&_ instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&_ instanceof ImageBitmap||typeof VideoFrame<"u"&&_ instanceof VideoFrame){let j=Math.floor(W*Z.width),xe=Math.floor(W*Z.height);d===void 0&&(d=f(j,xe));let ae=y?f(j,xe):d;return ae.width=j,ae.height=xe,ae.getContext("2d").drawImage(_,0,0,j,xe),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+Z.width+"x"+Z.height+") to ("+j+"x"+xe+")."),ae}else return"data"in _&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+Z.width+"x"+Z.height+")."),_;return _}function g(_){return _.generateMipmaps}function h(_){n.generateMipmap(_)}function I(_){return _.isWebGLCubeRenderTarget?n.TEXTURE_CUBE_MAP:_.isWebGL3DRenderTarget?n.TEXTURE_3D:_.isWebGLArrayRenderTarget||_.isCompressedArrayTexture?n.TEXTURE_2D_ARRAY:n.TEXTURE_2D}function E(_,y,L,W,Z=!1){if(_!==null){if(n[_]!==void 0)return n[_];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+_+"'")}let j=y;if(y===n.RED&&(L===n.FLOAT&&(j=n.R32F),L===n.HALF_FLOAT&&(j=n.R16F),L===n.UNSIGNED_BYTE&&(j=n.R8)),y===n.RED_INTEGER&&(L===n.UNSIGNED_BYTE&&(j=n.R8UI),L===n.UNSIGNED_SHORT&&(j=n.R16UI),L===n.UNSIGNED_INT&&(j=n.R32UI),L===n.BYTE&&(j=n.R8I),L===n.SHORT&&(j=n.R16I),L===n.INT&&(j=n.R32I)),y===n.RG&&(L===n.FLOAT&&(j=n.RG32F),L===n.HALF_FLOAT&&(j=n.RG16F),L===n.UNSIGNED_BYTE&&(j=n.RG8)),y===n.RG_INTEGER&&(L===n.UNSIGNED_BYTE&&(j=n.RG8UI),L===n.UNSIGNED_SHORT&&(j=n.RG16UI),L===n.UNSIGNED_INT&&(j=n.RG32UI),L===n.BYTE&&(j=n.RG8I),L===n.SHORT&&(j=n.RG16I),L===n.INT&&(j=n.RG32I)),y===n.RGB_INTEGER&&(L===n.UNSIGNED_BYTE&&(j=n.RGB8UI),L===n.UNSIGNED_SHORT&&(j=n.RGB16UI),L===n.UNSIGNED_INT&&(j=n.RGB32UI),L===n.BYTE&&(j=n.RGB8I),L===n.SHORT&&(j=n.RGB16I),L===n.INT&&(j=n.RGB32I)),y===n.RGBA_INTEGER&&(L===n.UNSIGNED_BYTE&&(j=n.RGBA8UI),L===n.UNSIGNED_SHORT&&(j=n.RGBA16UI),L===n.UNSIGNED_INT&&(j=n.RGBA32UI),L===n.BYTE&&(j=n.RGBA8I),L===n.SHORT&&(j=n.RGBA16I),L===n.INT&&(j=n.RGBA32I)),y===n.RGB&&(L===n.UNSIGNED_INT_5_9_9_9_REV&&(j=n.RGB9_E5),L===n.UNSIGNED_INT_10F_11F_11F_REV&&(j=n.R11F_G11F_B10F)),y===n.RGBA){let xe=Z?Gn:qe.getTransfer(W);L===n.FLOAT&&(j=n.RGBA32F),L===n.HALF_FLOAT&&(j=n.RGBA16F),L===n.UNSIGNED_BYTE&&(j=xe===Je?n.SRGB8_ALPHA8:n.RGBA8),L===n.UNSIGNED_SHORT_4_4_4_4&&(j=n.RGBA4),L===n.UNSIGNED_SHORT_5_5_5_1&&(j=n.RGB5_A1)}return(j===n.R16F||j===n.R32F||j===n.RG16F||j===n.RG32F||j===n.RGBA16F||j===n.RGBA32F)&&e.get("EXT_color_buffer_float"),j}function b(_,y){let L;return _?y===null||y===Qi||y===Mn?L=n.DEPTH24_STENCIL8:y===ni?L=n.DEPTH32F_STENCIL8:y===Bn&&(L=n.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):y===null||y===Qi||y===Mn?L=n.DEPTH_COMPONENT24:y===ni?L=n.DEPTH_COMPONENT32F:y===Bn&&(L=n.DEPTH_COMPONENT16),L}function C(_,y){return g(_)===!0||_.isFramebufferTexture&&_.minFilter!==Nt&&_.minFilter!==Vt?Math.log2(Math.max(y.width,y.height))+1:_.mipmaps!==void 0&&_.mipmaps.length>0?_.mipmaps.length:_.isCompressedTexture&&Array.isArray(_.image)?y.mipmaps.length:1}function M(_){let y=_.target;y.removeEventListener("dispose",M),w(y),y.isVideoTexture&&l.delete(y)}function v(_){let y=_.target;y.removeEventListener("dispose",v),x(y)}function w(_){let y=i.get(_);if(y.__webglInit===void 0)return;let L=_.source,W=m.get(L);if(W){let Z=W[y.__cacheKey];Z.usedTimes--,Z.usedTimes===0&&B(_),Object.keys(W).length===0&&m.delete(L)}i.remove(_)}function B(_){let y=i.get(_);n.deleteTexture(y.__webglTexture);let L=_.source,W=m.get(L);delete W[y.__cacheKey],r.memory.textures--}function x(_){let y=i.get(_);if(_.depthTexture&&(_.depthTexture.dispose(),i.remove(_.depthTexture)),_.isWebGLCubeRenderTarget)for(let W=0;W<6;W++){if(Array.isArray(y.__webglFramebuffer[W]))for(let Z=0;Z<y.__webglFramebuffer[W].length;Z++)n.deleteFramebuffer(y.__webglFramebuffer[W][Z]);else n.deleteFramebuffer(y.__webglFramebuffer[W]);y.__webglDepthbuffer&&n.deleteRenderbuffer(y.__webglDepthbuffer[W])}else{if(Array.isArray(y.__webglFramebuffer))for(let W=0;W<y.__webglFramebuffer.length;W++)n.deleteFramebuffer(y.__webglFramebuffer[W]);else n.deleteFramebuffer(y.__webglFramebuffer);if(y.__webglDepthbuffer&&n.deleteRenderbuffer(y.__webglDepthbuffer),y.__webglMultisampledFramebuffer&&n.deleteFramebuffer(y.__webglMultisampledFramebuffer),y.__webglColorRenderbuffer)for(let W=0;W<y.__webglColorRenderbuffer.length;W++)y.__webglColorRenderbuffer[W]&&n.deleteRenderbuffer(y.__webglColorRenderbuffer[W]);y.__webglDepthRenderbuffer&&n.deleteRenderbuffer(y.__webglDepthRenderbuffer)}let L=_.textures;for(let W=0,Z=L.length;W<Z;W++){let j=i.get(L[W]);j.__webglTexture&&(n.deleteTexture(j.__webglTexture),r.memory.textures--),i.remove(L[W])}i.remove(_)}let D=0;function T(){D=0}function P(){let _=D;return _>=a.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+_+" texture units while this GPU supports only "+a.maxTextures),D+=1,_}function O(_){let y=[];return y.push(_.wrapS),y.push(_.wrapT),y.push(_.wrapR||0),y.push(_.magFilter),y.push(_.minFilter),y.push(_.anisotropy),y.push(_.internalFormat),y.push(_.format),y.push(_.type),y.push(_.generateMipmaps),y.push(_.premultiplyAlpha),y.push(_.flipY),y.push(_.unpackAlignment),y.push(_.colorSpace),y.join()}function G(_,y){let L=i.get(_);if(_.isVideoTexture&&ke(_),_.isRenderTargetTexture===!1&&_.isExternalTexture!==!0&&_.version>0&&L.__version!==_.version){let W=_.image;if(W===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(W.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{q(L,_,y);return}}else _.isExternalTexture&&(L.__webglTexture=_.sourceTexture?_.sourceTexture:null);t.bindTexture(n.TEXTURE_2D,L.__webglTexture,n.TEXTURE0+y)}function k(_,y){let L=i.get(_);if(_.isRenderTargetTexture===!1&&_.version>0&&L.__version!==_.version){q(L,_,y);return}t.bindTexture(n.TEXTURE_2D_ARRAY,L.__webglTexture,n.TEXTURE0+y)}function J(_,y){let L=i.get(_);if(_.isRenderTargetTexture===!1&&_.version>0&&L.__version!==_.version){q(L,_,y);return}t.bindTexture(n.TEXTURE_3D,L.__webglTexture,n.TEXTURE0+y)}function H(_,y){let L=i.get(_);if(_.version>0&&L.__version!==_.version){K(L,_,y);return}t.bindTexture(n.TEXTURE_CUBE_MAP,L.__webglTexture,n.TEXTURE0+y)}let X={[Oa]:n.REPEAT,[xi]:n.CLAMP_TO_EDGE,[Ga]:n.MIRRORED_REPEAT},ne={[Nt]:n.NEAREST,[bc]:n.NEAREST_MIPMAP_NEAREST,[sa]:n.NEAREST_MIPMAP_LINEAR,[Vt]:n.LINEAR,[Cs]:n.LINEAR_MIPMAP_NEAREST,[Di]:n.LINEAR_MIPMAP_LINEAR},he={[Bc]:n.NEVER,[_c]:n.ALWAYS,[xc]:n.LESS,[_A]:n.LEQUAL,[Mc]:n.EQUAL,[wc]:n.GEQUAL,[Sc]:n.GREATER,[vc]:n.NOTEQUAL};function ue(_,y){if(y.type===ni&&e.has("OES_texture_float_linear")===!1&&(y.magFilter===Vt||y.magFilter===Cs||y.magFilter===sa||y.magFilter===Di||y.minFilter===Vt||y.minFilter===Cs||y.minFilter===sa||y.minFilter===Di)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),n.texParameteri(_,n.TEXTURE_WRAP_S,X[y.wrapS]),n.texParameteri(_,n.TEXTURE_WRAP_T,X[y.wrapT]),(_===n.TEXTURE_3D||_===n.TEXTURE_2D_ARRAY)&&n.texParameteri(_,n.TEXTURE_WRAP_R,X[y.wrapR]),n.texParameteri(_,n.TEXTURE_MAG_FILTER,ne[y.magFilter]),n.texParameteri(_,n.TEXTURE_MIN_FILTER,ne[y.minFilter]),y.compareFunction&&(n.texParameteri(_,n.TEXTURE_COMPARE_MODE,n.COMPARE_REF_TO_TEXTURE),n.texParameteri(_,n.TEXTURE_COMPARE_FUNC,he[y.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(y.magFilter===Nt||y.minFilter!==sa&&y.minFilter!==Di||y.type===ni&&e.has("OES_texture_float_linear")===!1)return;if(y.anisotropy>1||i.get(y).__currentAnisotropy){let L=e.get("EXT_texture_filter_anisotropic");n.texParameterf(_,L.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(y.anisotropy,a.getMaxAnisotropy())),i.get(y).__currentAnisotropy=y.anisotropy}}}function Ne(_,y){let L=!1;_.__webglInit===void 0&&(_.__webglInit=!0,y.addEventListener("dispose",M));let W=y.source,Z=m.get(W);Z===void 0&&(Z={},m.set(W,Z));let j=O(y);if(j!==_.__cacheKey){Z[j]===void 0&&(Z[j]={texture:n.createTexture(),usedTimes:0},r.memory.textures++,L=!0),Z[j].usedTimes++;let xe=Z[_.__cacheKey];xe!==void 0&&(Z[_.__cacheKey].usedTimes--,xe.usedTimes===0&&B(y)),_.__cacheKey=j,_.__webglTexture=Z[j].texture}return L}function Se(_,y,L){return Math.floor(Math.floor(_/L)/y)}function fe(_,y,L,W){let j=_.updateRanges;if(j.length===0)t.texSubImage2D(n.TEXTURE_2D,0,0,0,y.width,y.height,L,W,y.data);else{j.sort((te,le)=>te.start-le.start);let xe=0;for(let te=1;te<j.length;te++){let le=j[xe],De=j[te],Be=le.start+le.count,Ae=Se(De.start,y.width,4),Pe=Se(le.start,y.width,4);De.start<=Be+1&&Ae===Pe&&Se(De.start+De.count-1,y.width,4)===Ae?le.count=Math.max(le.count,De.start+De.count-le.start):(++xe,j[xe]=De)}j.length=xe+1;let ae=n.getParameter(n.UNPACK_ROW_LENGTH),Ce=n.getParameter(n.UNPACK_SKIP_PIXELS),ye=n.getParameter(n.UNPACK_SKIP_ROWS);n.pixelStorei(n.UNPACK_ROW_LENGTH,y.width);for(let te=0,le=j.length;te<le;te++){let De=j[te],Be=Math.floor(De.start/4),Ae=Math.ceil(De.count/4),Pe=Be%y.width,R=Math.floor(Be/y.width),ie=Ae,se=1;n.pixelStorei(n.UNPACK_SKIP_PIXELS,Pe),n.pixelStorei(n.UNPACK_SKIP_ROWS,R),t.texSubImage2D(n.TEXTURE_2D,0,Pe,R,ie,se,L,W,y.data)}_.clearUpdateRanges(),n.pixelStorei(n.UNPACK_ROW_LENGTH,ae),n.pixelStorei(n.UNPACK_SKIP_PIXELS,Ce),n.pixelStorei(n.UNPACK_SKIP_ROWS,ye)}}function q(_,y,L){let W=n.TEXTURE_2D;(y.isDataArrayTexture||y.isCompressedArrayTexture)&&(W=n.TEXTURE_2D_ARRAY),y.isData3DTexture&&(W=n.TEXTURE_3D);let Z=Ne(_,y),j=y.source;t.bindTexture(W,_.__webglTexture,n.TEXTURE0+L);let xe=i.get(j);if(j.version!==xe.__version||Z===!0){t.activeTexture(n.TEXTURE0+L);let ae=qe.getPrimaries(qe.workingColorSpace),Ce=y.colorSpace===pi?null:qe.getPrimaries(y.colorSpace),ye=y.colorSpace===pi||ae===Ce?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,y.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,y.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,ye);let te=p(y.image,!1,a.maxTextureSize);te=dt(y,te);let le=s.convert(y.format,y.colorSpace),De=s.convert(y.type),Be=E(y.internalFormat,le,De,y.colorSpace,y.isVideoTexture);ue(W,y);let Ae,Pe=y.mipmaps,R=y.isVideoTexture!==!0,ie=xe.__version===void 0||Z===!0,se=j.dataReady,ge=C(y,te);if(y.isDepthTexture)Be=b(y.format===Sn,y.type),ie&&(R?t.texStorage2D(n.TEXTURE_2D,1,Be,te.width,te.height):t.texImage2D(n.TEXTURE_2D,0,Be,te.width,te.height,0,le,De,null));else if(y.isDataTexture)if(Pe.length>0){R&&ie&&t.texStorage2D(n.TEXTURE_2D,ge,Be,Pe[0].width,Pe[0].height);for(let $=0,Y=Pe.length;$<Y;$++)Ae=Pe[$],R?se&&t.texSubImage2D(n.TEXTURE_2D,$,0,0,Ae.width,Ae.height,le,De,Ae.data):t.texImage2D(n.TEXTURE_2D,$,Be,Ae.width,Ae.height,0,le,De,Ae.data);y.generateMipmaps=!1}else R?(ie&&t.texStorage2D(n.TEXTURE_2D,ge,Be,te.width,te.height),se&&fe(y,te,le,De)):t.texImage2D(n.TEXTURE_2D,0,Be,te.width,te.height,0,le,De,te.data);else if(y.isCompressedTexture)if(y.isCompressedArrayTexture){R&&ie&&t.texStorage3D(n.TEXTURE_2D_ARRAY,ge,Be,Pe[0].width,Pe[0].height,te.depth);for(let $=0,Y=Pe.length;$<Y;$++)if(Ae=Pe[$],y.format!==kt)if(le!==null)if(R){if(se)if(y.layerUpdates.size>0){let Ie=NA(Ae.width,Ae.height,y.format,y.type);for(let Re of y.layerUpdates){let $e=Ae.data.subarray(Re*Ie/Ae.data.BYTES_PER_ELEMENT,(Re+1)*Ie/Ae.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,$,0,0,Re,Ae.width,Ae.height,1,le,$e)}y.clearLayerUpdates()}else t.compressedTexSubImage3D(n.TEXTURE_2D_ARRAY,$,0,0,0,Ae.width,Ae.height,te.depth,le,Ae.data)}else t.compressedTexImage3D(n.TEXTURE_2D_ARRAY,$,Be,Ae.width,Ae.height,te.depth,0,Ae.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else R?se&&t.texSubImage3D(n.TEXTURE_2D_ARRAY,$,0,0,0,Ae.width,Ae.height,te.depth,le,De,Ae.data):t.texImage3D(n.TEXTURE_2D_ARRAY,$,Be,Ae.width,Ae.height,te.depth,0,le,De,Ae.data)}else{R&&ie&&t.texStorage2D(n.TEXTURE_2D,ge,Be,Pe[0].width,Pe[0].height);for(let $=0,Y=Pe.length;$<Y;$++)Ae=Pe[$],y.format!==kt?le!==null?R?se&&t.compressedTexSubImage2D(n.TEXTURE_2D,$,0,0,Ae.width,Ae.height,le,Ae.data):t.compressedTexImage2D(n.TEXTURE_2D,$,Be,Ae.width,Ae.height,0,Ae.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):R?se&&t.texSubImage2D(n.TEXTURE_2D,$,0,0,Ae.width,Ae.height,le,De,Ae.data):t.texImage2D(n.TEXTURE_2D,$,Be,Ae.width,Ae.height,0,le,De,Ae.data)}else if(y.isDataArrayTexture)if(R){if(ie&&t.texStorage3D(n.TEXTURE_2D_ARRAY,ge,Be,te.width,te.height,te.depth),se)if(y.layerUpdates.size>0){let $=NA(te.width,te.height,y.format,y.type);for(let Y of y.layerUpdates){let Ie=te.data.subarray(Y*$/te.data.BYTES_PER_ELEMENT,(Y+1)*$/te.data.BYTES_PER_ELEMENT);t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,Y,te.width,te.height,1,le,De,Ie)}y.clearLayerUpdates()}else t.texSubImage3D(n.TEXTURE_2D_ARRAY,0,0,0,0,te.width,te.height,te.depth,le,De,te.data)}else t.texImage3D(n.TEXTURE_2D_ARRAY,0,Be,te.width,te.height,te.depth,0,le,De,te.data);else if(y.isData3DTexture)R?(ie&&t.texStorage3D(n.TEXTURE_3D,ge,Be,te.width,te.height,te.depth),se&&t.texSubImage3D(n.TEXTURE_3D,0,0,0,0,te.width,te.height,te.depth,le,De,te.data)):t.texImage3D(n.TEXTURE_3D,0,Be,te.width,te.height,te.depth,0,le,De,te.data);else if(y.isFramebufferTexture){if(ie)if(R)t.texStorage2D(n.TEXTURE_2D,ge,Be,te.width,te.height);else{let $=te.width,Y=te.height;for(let Ie=0;Ie<ge;Ie++)t.texImage2D(n.TEXTURE_2D,Ie,Be,$,Y,0,le,De,null),$>>=1,Y>>=1}}else if(Pe.length>0){if(R&&ie){let $=ot(Pe[0]);t.texStorage2D(n.TEXTURE_2D,ge,Be,$.width,$.height)}for(let $=0,Y=Pe.length;$<Y;$++)Ae=Pe[$],R?se&&t.texSubImage2D(n.TEXTURE_2D,$,0,0,le,De,Ae):t.texImage2D(n.TEXTURE_2D,$,Be,le,De,Ae);y.generateMipmaps=!1}else if(R){if(ie){let $=ot(te);t.texStorage2D(n.TEXTURE_2D,ge,Be,$.width,$.height)}se&&t.texSubImage2D(n.TEXTURE_2D,0,0,0,le,De,te)}else t.texImage2D(n.TEXTURE_2D,0,Be,le,De,te);g(y)&&h(W),xe.__version=j.version,y.onUpdate&&y.onUpdate(y)}_.__version=y.version}function K(_,y,L){if(y.image.length!==6)return;let W=Ne(_,y),Z=y.source;t.bindTexture(n.TEXTURE_CUBE_MAP,_.__webglTexture,n.TEXTURE0+L);let j=i.get(Z);if(Z.version!==j.__version||W===!0){t.activeTexture(n.TEXTURE0+L);let xe=qe.getPrimaries(qe.workingColorSpace),ae=y.colorSpace===pi?null:qe.getPrimaries(y.colorSpace),Ce=y.colorSpace===pi||xe===ae?n.NONE:n.BROWSER_DEFAULT_WEBGL;n.pixelStorei(n.UNPACK_FLIP_Y_WEBGL,y.flipY),n.pixelStorei(n.UNPACK_PREMULTIPLY_ALPHA_WEBGL,y.premultiplyAlpha),n.pixelStorei(n.UNPACK_ALIGNMENT,y.unpackAlignment),n.pixelStorei(n.UNPACK_COLORSPACE_CONVERSION_WEBGL,Ce);let ye=y.isCompressedTexture||y.image[0].isCompressedTexture,te=y.image[0]&&y.image[0].isDataTexture,le=[];for(let Y=0;Y<6;Y++)!ye&&!te?le[Y]=p(y.image[Y],!0,a.maxCubemapSize):le[Y]=te?y.image[Y].image:y.image[Y],le[Y]=dt(y,le[Y]);let De=le[0],Be=s.convert(y.format,y.colorSpace),Ae=s.convert(y.type),Pe=E(y.internalFormat,Be,Ae,y.colorSpace),R=y.isVideoTexture!==!0,ie=j.__version===void 0||W===!0,se=Z.dataReady,ge=C(y,De);ue(n.TEXTURE_CUBE_MAP,y);let $;if(ye){R&&ie&&t.texStorage2D(n.TEXTURE_CUBE_MAP,ge,Pe,De.width,De.height);for(let Y=0;Y<6;Y++){$=le[Y].mipmaps;for(let Ie=0;Ie<$.length;Ie++){let Re=$[Ie];y.format!==kt?Be!==null?R?se&&t.compressedTexSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie,0,0,Re.width,Re.height,Be,Re.data):t.compressedTexImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie,Pe,Re.width,Re.height,0,Re.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):R?se&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie,0,0,Re.width,Re.height,Be,Ae,Re.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie,Pe,Re.width,Re.height,0,Be,Ae,Re.data)}}}else{if($=y.mipmaps,R&&ie){$.length>0&&ge++;let Y=ot(le[0]);t.texStorage2D(n.TEXTURE_CUBE_MAP,ge,Pe,Y.width,Y.height)}for(let Y=0;Y<6;Y++)if(te){R?se&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,0,0,0,le[Y].width,le[Y].height,Be,Ae,le[Y].data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,0,Pe,le[Y].width,le[Y].height,0,Be,Ae,le[Y].data);for(let Ie=0;Ie<$.length;Ie++){let $e=$[Ie].image[Y].image;R?se&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie+1,0,0,$e.width,$e.height,Be,Ae,$e.data):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie+1,Pe,$e.width,$e.height,0,Be,Ae,$e.data)}}else{R?se&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,0,0,0,Be,Ae,le[Y]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,0,Pe,Be,Ae,le[Y]);for(let Ie=0;Ie<$.length;Ie++){let Re=$[Ie];R?se&&t.texSubImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie+1,0,0,Be,Ae,Re.image[Y]):t.texImage2D(n.TEXTURE_CUBE_MAP_POSITIVE_X+Y,Ie+1,Pe,Be,Ae,Re.image[Y])}}}g(y)&&h(n.TEXTURE_CUBE_MAP),j.__version=Z.version,y.onUpdate&&y.onUpdate(y)}_.__version=y.version}function oe(_,y,L,W,Z,j){let xe=s.convert(L.format,L.colorSpace),ae=s.convert(L.type),Ce=E(L.internalFormat,xe,ae,L.colorSpace),ye=i.get(y),te=i.get(L);if(te.__renderTarget=y,!ye.__hasExternalTextures){let le=Math.max(1,y.width>>j),De=Math.max(1,y.height>>j);Z===n.TEXTURE_3D||Z===n.TEXTURE_2D_ARRAY?t.texImage3D(Z,j,Ce,le,De,y.depth,0,xe,ae,null):t.texImage2D(Z,j,Ce,le,De,0,xe,ae,null)}t.bindFramebuffer(n.FRAMEBUFFER,_),Ee(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,W,Z,te.__webglTexture,0,nt(y)):(Z===n.TEXTURE_2D||Z>=n.TEXTURE_CUBE_MAP_POSITIVE_X&&Z<=n.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&n.framebufferTexture2D(n.FRAMEBUFFER,W,Z,te.__webglTexture,j),t.bindFramebuffer(n.FRAMEBUFFER,null)}function Me(_,y,L){if(n.bindRenderbuffer(n.RENDERBUFFER,_),y.depthBuffer){let W=y.depthTexture,Z=W&&W.isDepthTexture?W.type:null,j=b(y.stencilBuffer,Z),xe=y.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,ae=nt(y);Ee(y)?A.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,ae,j,y.width,y.height):L?n.renderbufferStorageMultisample(n.RENDERBUFFER,ae,j,y.width,y.height):n.renderbufferStorage(n.RENDERBUFFER,j,y.width,y.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,xe,n.RENDERBUFFER,_)}else{let W=y.textures;for(let Z=0;Z<W.length;Z++){let j=W[Z],xe=s.convert(j.format,j.colorSpace),ae=s.convert(j.type),Ce=E(j.internalFormat,xe,ae,j.colorSpace),ye=nt(y);L&&Ee(y)===!1?n.renderbufferStorageMultisample(n.RENDERBUFFER,ye,Ce,y.width,y.height):Ee(y)?A.renderbufferStorageMultisampleEXT(n.RENDERBUFFER,ye,Ce,y.width,y.height):n.renderbufferStorage(n.RENDERBUFFER,Ce,y.width,y.height)}}n.bindRenderbuffer(n.RENDERBUFFER,null)}function me(_,y){if(y&&y.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(t.bindFramebuffer(n.FRAMEBUFFER,_),!(y.depthTexture&&y.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");let W=i.get(y.depthTexture);W.__renderTarget=y,(!W.__webglTexture||y.depthTexture.image.width!==y.width||y.depthTexture.image.height!==y.height)&&(y.depthTexture.image.width=y.width,y.depthTexture.image.height=y.height,y.depthTexture.needsUpdate=!0),G(y.depthTexture,0);let Z=W.__webglTexture,j=nt(y);if(y.depthTexture.format===gn)Ee(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,Z,0,j):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_ATTACHMENT,n.TEXTURE_2D,Z,0);else if(y.depthTexture.format===Sn)Ee(y)?A.framebufferTexture2DMultisampleEXT(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,Z,0,j):n.framebufferTexture2D(n.FRAMEBUFFER,n.DEPTH_STENCIL_ATTACHMENT,n.TEXTURE_2D,Z,0);else throw new Error("Unknown depthTexture format")}function Ge(_){let y=i.get(_),L=_.isWebGLCubeRenderTarget===!0;if(y.__boundDepthTexture!==_.depthTexture){let W=_.depthTexture;if(y.__depthDisposeCallback&&y.__depthDisposeCallback(),W){let Z=()=>{delete y.__boundDepthTexture,delete y.__depthDisposeCallback,W.removeEventListener("dispose",Z)};W.addEventListener("dispose",Z),y.__depthDisposeCallback=Z}y.__boundDepthTexture=W}if(_.depthTexture&&!y.__autoAllocateDepthBuffer){if(L)throw new Error("target.depthTexture not supported in Cube render targets");let W=_.texture.mipmaps;W&&W.length>0?me(y.__webglFramebuffer[0],_):me(y.__webglFramebuffer,_)}else if(L){y.__webglDepthbuffer=[];for(let W=0;W<6;W++)if(t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer[W]),y.__webglDepthbuffer[W]===void 0)y.__webglDepthbuffer[W]=n.createRenderbuffer(),Me(y.__webglDepthbuffer[W],_,!1);else{let Z=_.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,j=y.__webglDepthbuffer[W];n.bindRenderbuffer(n.RENDERBUFFER,j),n.framebufferRenderbuffer(n.FRAMEBUFFER,Z,n.RENDERBUFFER,j)}}else{let W=_.texture.mipmaps;if(W&&W.length>0?t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer[0]):t.bindFramebuffer(n.FRAMEBUFFER,y.__webglFramebuffer),y.__webglDepthbuffer===void 0)y.__webglDepthbuffer=n.createRenderbuffer(),Me(y.__webglDepthbuffer,_,!1);else{let Z=_.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,j=y.__webglDepthbuffer;n.bindRenderbuffer(n.RENDERBUFFER,j),n.framebufferRenderbuffer(n.FRAMEBUFFER,Z,n.RENDERBUFFER,j)}}t.bindFramebuffer(n.FRAMEBUFFER,null)}function gt(_,y,L){let W=i.get(_);y!==void 0&&oe(W.__webglFramebuffer,_,_.texture,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,0),L!==void 0&&Ge(_)}function Q(_){let y=_.texture,L=i.get(_),W=i.get(y);_.addEventListener("dispose",v);let Z=_.textures,j=_.isWebGLCubeRenderTarget===!0,xe=Z.length>1;if(xe||(W.__webglTexture===void 0&&(W.__webglTexture=n.createTexture()),W.__version=y.version,r.memory.textures++),j){L.__webglFramebuffer=[];for(let ae=0;ae<6;ae++)if(y.mipmaps&&y.mipmaps.length>0){L.__webglFramebuffer[ae]=[];for(let Ce=0;Ce<y.mipmaps.length;Ce++)L.__webglFramebuffer[ae][Ce]=n.createFramebuffer()}else L.__webglFramebuffer[ae]=n.createFramebuffer()}else{if(y.mipmaps&&y.mipmaps.length>0){L.__webglFramebuffer=[];for(let ae=0;ae<y.mipmaps.length;ae++)L.__webglFramebuffer[ae]=n.createFramebuffer()}else L.__webglFramebuffer=n.createFramebuffer();if(xe)for(let ae=0,Ce=Z.length;ae<Ce;ae++){let ye=i.get(Z[ae]);ye.__webglTexture===void 0&&(ye.__webglTexture=n.createTexture(),r.memory.textures++)}if(_.samples>0&&Ee(_)===!1){L.__webglMultisampledFramebuffer=n.createFramebuffer(),L.__webglColorRenderbuffer=[],t.bindFramebuffer(n.FRAMEBUFFER,L.__webglMultisampledFramebuffer);for(let ae=0;ae<Z.length;ae++){let Ce=Z[ae];L.__webglColorRenderbuffer[ae]=n.createRenderbuffer(),n.bindRenderbuffer(n.RENDERBUFFER,L.__webglColorRenderbuffer[ae]);let ye=s.convert(Ce.format,Ce.colorSpace),te=s.convert(Ce.type),le=E(Ce.internalFormat,ye,te,Ce.colorSpace,_.isXRRenderTarget===!0),De=nt(_);n.renderbufferStorageMultisample(n.RENDERBUFFER,De,le,_.width,_.height),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ae,n.RENDERBUFFER,L.__webglColorRenderbuffer[ae])}n.bindRenderbuffer(n.RENDERBUFFER,null),_.depthBuffer&&(L.__webglDepthRenderbuffer=n.createRenderbuffer(),Me(L.__webglDepthRenderbuffer,_,!0)),t.bindFramebuffer(n.FRAMEBUFFER,null)}}if(j){t.bindTexture(n.TEXTURE_CUBE_MAP,W.__webglTexture),ue(n.TEXTURE_CUBE_MAP,y);for(let ae=0;ae<6;ae++)if(y.mipmaps&&y.mipmaps.length>0)for(let Ce=0;Ce<y.mipmaps.length;Ce++)oe(L.__webglFramebuffer[ae][Ce],_,y,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+ae,Ce);else oe(L.__webglFramebuffer[ae],_,y,n.COLOR_ATTACHMENT0,n.TEXTURE_CUBE_MAP_POSITIVE_X+ae,0);g(y)&&h(n.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(xe){for(let ae=0,Ce=Z.length;ae<Ce;ae++){let ye=Z[ae],te=i.get(ye),le=n.TEXTURE_2D;(_.isWebGL3DRenderTarget||_.isWebGLArrayRenderTarget)&&(le=_.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(le,te.__webglTexture),ue(le,ye),oe(L.__webglFramebuffer,_,ye,n.COLOR_ATTACHMENT0+ae,le,0),g(ye)&&h(le)}t.unbindTexture()}else{let ae=n.TEXTURE_2D;if((_.isWebGL3DRenderTarget||_.isWebGLArrayRenderTarget)&&(ae=_.isWebGL3DRenderTarget?n.TEXTURE_3D:n.TEXTURE_2D_ARRAY),t.bindTexture(ae,W.__webglTexture),ue(ae,y),y.mipmaps&&y.mipmaps.length>0)for(let Ce=0;Ce<y.mipmaps.length;Ce++)oe(L.__webglFramebuffer[Ce],_,y,n.COLOR_ATTACHMENT0,ae,Ce);else oe(L.__webglFramebuffer,_,y,n.COLOR_ATTACHMENT0,ae,0);g(y)&&h(ae),t.unbindTexture()}_.depthBuffer&&Ge(_)}function it(_){let y=_.textures;for(let L=0,W=y.length;L<W;L++){let Z=y[L];if(g(Z)){let j=I(_),xe=i.get(Z).__webglTexture;t.bindTexture(j,xe),h(j),t.unbindTexture()}}}let Fe=[],Qe=[];function be(_){if(_.samples>0){if(Ee(_)===!1){let y=_.textures,L=_.width,W=_.height,Z=n.COLOR_BUFFER_BIT,j=_.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT,xe=i.get(_),ae=y.length>1;if(ae)for(let ye=0;ye<y.length;ye++)t.bindFramebuffer(n.FRAMEBUFFER,xe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ye,n.RENDERBUFFER,null),t.bindFramebuffer(n.FRAMEBUFFER,xe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ye,n.TEXTURE_2D,null,0);t.bindFramebuffer(n.READ_FRAMEBUFFER,xe.__webglMultisampledFramebuffer);let Ce=_.texture.mipmaps;Ce&&Ce.length>0?t.bindFramebuffer(n.DRAW_FRAMEBUFFER,xe.__webglFramebuffer[0]):t.bindFramebuffer(n.DRAW_FRAMEBUFFER,xe.__webglFramebuffer);for(let ye=0;ye<y.length;ye++){if(_.resolveDepthBuffer&&(_.depthBuffer&&(Z|=n.DEPTH_BUFFER_BIT),_.stencilBuffer&&_.resolveStencilBuffer&&(Z|=n.STENCIL_BUFFER_BIT)),ae){n.framebufferRenderbuffer(n.READ_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.RENDERBUFFER,xe.__webglColorRenderbuffer[ye]);let te=i.get(y[ye]).__webglTexture;n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,te,0)}n.blitFramebuffer(0,0,L,W,0,0,L,W,Z,n.NEAREST),o===!0&&(Fe.length=0,Qe.length=0,Fe.push(n.COLOR_ATTACHMENT0+ye),_.depthBuffer&&_.resolveDepthBuffer===!1&&(Fe.push(j),Qe.push(j),n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,Qe)),n.invalidateFramebuffer(n.READ_FRAMEBUFFER,Fe))}if(t.bindFramebuffer(n.READ_FRAMEBUFFER,null),t.bindFramebuffer(n.DRAW_FRAMEBUFFER,null),ae)for(let ye=0;ye<y.length;ye++){t.bindFramebuffer(n.FRAMEBUFFER,xe.__webglMultisampledFramebuffer),n.framebufferRenderbuffer(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0+ye,n.RENDERBUFFER,xe.__webglColorRenderbuffer[ye]);let te=i.get(y[ye]).__webglTexture;t.bindFramebuffer(n.FRAMEBUFFER,xe.__webglFramebuffer),n.framebufferTexture2D(n.DRAW_FRAMEBUFFER,n.COLOR_ATTACHMENT0+ye,n.TEXTURE_2D,te,0)}t.bindFramebuffer(n.DRAW_FRAMEBUFFER,xe.__webglMultisampledFramebuffer)}else if(_.depthBuffer&&_.resolveDepthBuffer===!1&&o){let y=_.stencilBuffer?n.DEPTH_STENCIL_ATTACHMENT:n.DEPTH_ATTACHMENT;n.invalidateFramebuffer(n.DRAW_FRAMEBUFFER,[y])}}}function nt(_){return Math.min(a.maxSamples,_.samples)}function Ee(_){let y=i.get(_);return _.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&y.__useRenderToTexture!==!1}function ke(_){let y=r.render.frame;l.get(_)!==y&&(l.set(_,y),_.update())}function dt(_,y){let L=_.colorSpace,W=_.format,Z=_.type;return _.isCompressedTexture===!0||_.isVideoTexture===!0||L!==zi&&L!==pi&&(qe.getTransfer(L)===Je?(W!==kt||Z!==Wt)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",L)),y}function ot(_){return typeof HTMLImageElement<"u"&&_ instanceof HTMLImageElement?(c.width=_.naturalWidth||_.width,c.height=_.naturalHeight||_.height):typeof VideoFrame<"u"&&_ instanceof VideoFrame?(c.width=_.displayWidth,c.height=_.displayHeight):(c.width=_.width,c.height=_.height),c}this.allocateTextureUnit=P,this.resetTextureUnits=T,this.setTexture2D=G,this.setTexture2DArray=k,this.setTexture3D=J,this.setTextureCube=H,this.rebindTextures=gt,this.setupRenderTarget=Q,this.updateRenderTargetMipmap=it,this.updateMultisampleRenderTarget=be,this.setupDepthRenderbuffer=Ge,this.setupFrameBufferTexture=oe,this.useMultisampledRTT=Ee}function Yg(n,e){function t(i,a=pi){let s,r=qe.getTransfer(a);if(i===Wt)return n.UNSIGNED_BYTE;if(i===Bs)return n.UNSIGNED_SHORT_4_4_4_4;if(i===xs)return n.UNSIGNED_SHORT_5_5_5_1;if(i===yA)return n.UNSIGNED_INT_5_9_9_9_REV;if(i===BA)return n.UNSIGNED_INT_10F_11F_11F_REV;if(i===EA)return n.BYTE;if(i===CA)return n.SHORT;if(i===Bn)return n.UNSIGNED_SHORT;if(i===ys)return n.INT;if(i===Qi)return n.UNSIGNED_INT;if(i===ni)return n.FLOAT;if(i===xn)return n.HALF_FLOAT;if(i===xA)return n.ALPHA;if(i===MA)return n.RGB;if(i===kt)return n.RGBA;if(i===gn)return n.DEPTH_COMPONENT;if(i===Sn)return n.DEPTH_STENCIL;if(i===SA)return n.RED;if(i===Ms)return n.RED_INTEGER;if(i===vA)return n.RG;if(i===Ss)return n.RG_INTEGER;if(i===vs)return n.RGBA_INTEGER;if(i===ra||i===Aa||i===oa||i===ca)if(r===Je)if(s=e.get("WEBGL_compressed_texture_s3tc_srgb"),s!==null){if(i===ra)return s.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(i===Aa)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(i===oa)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(i===ca)return s.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(s=e.get("WEBGL_compressed_texture_s3tc"),s!==null){if(i===ra)return s.COMPRESSED_RGB_S3TC_DXT1_EXT;if(i===Aa)return s.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(i===oa)return s.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(i===ca)return s.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(i===ws||i===_s||i===Ds||i===Qs)if(s=e.get("WEBGL_compressed_texture_pvrtc"),s!==null){if(i===ws)return s.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(i===_s)return s.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(i===Ds)return s.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(i===Qs)return s.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(i===Ts||i===Rs||i===Fs)if(s=e.get("WEBGL_compressed_texture_etc"),s!==null){if(i===Ts||i===Rs)return r===Je?s.COMPRESSED_SRGB8_ETC2:s.COMPRESSED_RGB8_ETC2;if(i===Fs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:s.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(i===Us||i===Ns||i===Ps||i===ks||i===Ls||i===Os||i===Gs||i===Hs||i===zs||i===Vs||i===qs||i===js||i===Ws||i===Ks)if(s=e.get("WEBGL_compressed_texture_astc"),s!==null){if(i===Us)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:s.COMPRESSED_RGBA_ASTC_4x4_KHR;if(i===Ns)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:s.COMPRESSED_RGBA_ASTC_5x4_KHR;if(i===Ps)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:s.COMPRESSED_RGBA_ASTC_5x5_KHR;if(i===ks)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:s.COMPRESSED_RGBA_ASTC_6x5_KHR;if(i===Ls)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:s.COMPRESSED_RGBA_ASTC_6x6_KHR;if(i===Os)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:s.COMPRESSED_RGBA_ASTC_8x5_KHR;if(i===Gs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:s.COMPRESSED_RGBA_ASTC_8x6_KHR;if(i===Hs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:s.COMPRESSED_RGBA_ASTC_8x8_KHR;if(i===zs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:s.COMPRESSED_RGBA_ASTC_10x5_KHR;if(i===Vs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:s.COMPRESSED_RGBA_ASTC_10x6_KHR;if(i===qs)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:s.COMPRESSED_RGBA_ASTC_10x8_KHR;if(i===js)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:s.COMPRESSED_RGBA_ASTC_10x10_KHR;if(i===Ws)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:s.COMPRESSED_RGBA_ASTC_12x10_KHR;if(i===Ks)return r===Je?s.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:s.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(i===Js||i===Ys||i===Xs)if(s=e.get("EXT_texture_compression_bptc"),s!==null){if(i===Js)return r===Je?s.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:s.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(i===Ys)return s.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(i===Xs)return s.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(i===Zs||i===$s||i===er||i===tr)if(s=e.get("EXT_texture_compression_rgtc"),s!==null){if(i===Zs)return s.COMPRESSED_RED_RGTC1_EXT;if(i===$s)return s.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(i===er)return s.COMPRESSED_RED_GREEN_RGTC2_EXT;if(i===tr)return s.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return i===Mn?n.UNSIGNED_INT_24_8:n[i]!==void 0?n[i]:null}return{convert:t}}var Xg=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Zg=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,JA=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new Zn(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new jt({vertexShader:Xg,fragmentShader:Zg,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new Pt(new ea(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},YA=class extends Zt{constructor(e,t){super();let i=this,a=null,s=1,r=null,A="local-floor",o=1,c=null,l=null,d=null,m=null,u=null,f=null,p=typeof XRWebGLBinding<"u",g=new JA,h={},I=t.getContextAttributes(),E=null,b=null,C=[],M=[],v=new ze,w=null,B=new It;B.viewport=new rt;let x=new It;x.viewport=new rt;let D=[B,x],T=new ls,P=null,O=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(q){let K=C[q];return K===void 0&&(K=new Cn,C[q]=K),K.getTargetRaySpace()},this.getControllerGrip=function(q){let K=C[q];return K===void 0&&(K=new Cn,C[q]=K),K.getGripSpace()},this.getHand=function(q){let K=C[q];return K===void 0&&(K=new Cn,C[q]=K),K.getHandSpace()};function G(q){let K=M.indexOf(q.inputSource);if(K===-1)return;let oe=C[K];oe!==void 0&&(oe.update(q.inputSource,q.frame,c||r),oe.dispatchEvent({type:q.type,data:q.inputSource}))}function k(){a.removeEventListener("select",G),a.removeEventListener("selectstart",G),a.removeEventListener("selectend",G),a.removeEventListener("squeeze",G),a.removeEventListener("squeezestart",G),a.removeEventListener("squeezeend",G),a.removeEventListener("end",k),a.removeEventListener("inputsourceschange",J);for(let q=0;q<C.length;q++){let K=M[q];K!==null&&(M[q]=null,C[q].disconnect(K))}P=null,O=null,g.reset();for(let q in h)delete h[q];e.setRenderTarget(E),u=null,m=null,d=null,a=null,b=null,fe.stop(),i.isPresenting=!1,e.setPixelRatio(w),e.setSize(v.width,v.height,!1),i.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(q){s=q,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(q){A=q,i.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||r},this.setReferenceSpace=function(q){c=q},this.getBaseLayer=function(){return m!==null?m:u},this.getBinding=function(){return d===null&&p&&(d=new XRWebGLBinding(a,t)),d},this.getFrame=function(){return f},this.getSession=function(){return a},this.setSession=async function(q){if(a=q,a!==null){if(E=e.getRenderTarget(),a.addEventListener("select",G),a.addEventListener("selectstart",G),a.addEventListener("selectend",G),a.addEventListener("squeeze",G),a.addEventListener("squeezestart",G),a.addEventListener("squeezeend",G),a.addEventListener("end",k),a.addEventListener("inputsourceschange",J),I.xrCompatible!==!0&&await t.makeXRCompatible(),w=e.getPixelRatio(),e.getSize(v),p&&"createProjectionLayer"in XRWebGLBinding.prototype){let oe=null,Me=null,me=null;I.depth&&(me=I.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,oe=I.stencil?Sn:gn,Me=I.stencil?Mn:Qi);let Ge={colorFormat:t.RGBA8,depthFormat:me,scaleFactor:s};d=this.getBinding(),m=d.createProjectionLayer(Ge),a.updateRenderState({layers:[m]}),e.setPixelRatio(1),e.setSize(m.textureWidth,m.textureHeight,!1),b=new $t(m.textureWidth,m.textureHeight,{format:kt,type:Wt,depthTexture:new Xn(m.textureWidth,m.textureHeight,Me,void 0,void 0,void 0,void 0,void 0,void 0,oe),stencilBuffer:I.stencil,colorSpace:e.outputColorSpace,samples:I.antialias?4:0,resolveDepthBuffer:m.ignoreDepthValues===!1,resolveStencilBuffer:m.ignoreDepthValues===!1})}else{let oe={antialias:I.antialias,alpha:!0,depth:I.depth,stencil:I.stencil,framebufferScaleFactor:s};u=new XRWebGLLayer(a,t,oe),a.updateRenderState({baseLayer:u}),e.setPixelRatio(1),e.setSize(u.framebufferWidth,u.framebufferHeight,!1),b=new $t(u.framebufferWidth,u.framebufferHeight,{format:kt,type:Wt,colorSpace:e.outputColorSpace,stencilBuffer:I.stencil,resolveDepthBuffer:u.ignoreDepthValues===!1,resolveStencilBuffer:u.ignoreDepthValues===!1})}b.isXRRenderTarget=!0,this.setFoveation(o),c=null,r=await a.requestReferenceSpace(A),fe.setContext(a),fe.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(a!==null)return a.environmentBlendMode},this.getDepthTexture=function(){return g.getDepthTexture()};function J(q){for(let K=0;K<q.removed.length;K++){let oe=q.removed[K],Me=M.indexOf(oe);Me>=0&&(M[Me]=null,C[Me].disconnect(oe))}for(let K=0;K<q.added.length;K++){let oe=q.added[K],Me=M.indexOf(oe);if(Me===-1){for(let Ge=0;Ge<C.length;Ge++)if(Ge>=M.length){M.push(oe),Me=Ge;break}else if(M[Ge]===null){M[Ge]=oe,Me=Ge;break}if(Me===-1)break}let me=C[Me];me&&me.connect(oe)}}let H=new F,X=new F;function ne(q,K,oe){H.setFromMatrixPosition(K.matrixWorld),X.setFromMatrixPosition(oe.matrixWorld);let Me=H.distanceTo(X),me=K.projectionMatrix.elements,Ge=oe.projectionMatrix.elements,gt=me[14]/(me[10]-1),Q=me[14]/(me[10]+1),it=(me[9]+1)/me[5],Fe=(me[9]-1)/me[5],Qe=(me[8]-1)/me[0],be=(Ge[8]+1)/Ge[0],nt=gt*Qe,Ee=gt*be,ke=Me/(-Qe+be),dt=ke*-Qe;if(K.matrixWorld.decompose(q.position,q.quaternion,q.scale),q.translateX(dt),q.translateZ(ke),q.matrixWorld.compose(q.position,q.quaternion,q.scale),q.matrixWorldInverse.copy(q.matrixWorld).invert(),me[10]===-1)q.projectionMatrix.copy(K.projectionMatrix),q.projectionMatrixInverse.copy(K.projectionMatrixInverse);else{let ot=gt+ke,_=Q+ke,y=nt-dt,L=Ee+(Me-dt),W=it*Q/_*ot,Z=Fe*Q/_*ot;q.projectionMatrix.makePerspective(y,L,W,Z,ot,_),q.projectionMatrixInverse.copy(q.projectionMatrix).invert()}}function he(q,K){K===null?q.matrixWorld.copy(q.matrix):q.matrixWorld.multiplyMatrices(K.matrixWorld,q.matrix),q.matrixWorldInverse.copy(q.matrixWorld).invert()}this.updateCamera=function(q){if(a===null)return;let K=q.near,oe=q.far;g.texture!==null&&(g.depthNear>0&&(K=g.depthNear),g.depthFar>0&&(oe=g.depthFar)),T.near=x.near=B.near=K,T.far=x.far=B.far=oe,(P!==T.near||O!==T.far)&&(a.updateRenderState({depthNear:T.near,depthFar:T.far}),P=T.near,O=T.far),T.layers.mask=q.layers.mask|6,B.layers.mask=T.layers.mask&3,x.layers.mask=T.layers.mask&5;let Me=q.parent,me=T.cameras;he(T,Me);for(let Ge=0;Ge<me.length;Ge++)he(me[Ge],Me);me.length===2?ne(T,B,x):T.projectionMatrix.copy(B.projectionMatrix),ue(q,T,Me)};function ue(q,K,oe){oe===null?q.matrix.copy(K.matrixWorld):(q.matrix.copy(oe.matrixWorld),q.matrix.invert(),q.matrix.multiply(K.matrixWorld)),q.matrix.decompose(q.position,q.quaternion,q.scale),q.updateMatrixWorld(!0),q.projectionMatrix.copy(K.projectionMatrix),q.projectionMatrixInverse.copy(K.projectionMatrixInverse),q.isPerspectiveCamera&&(q.fov=pn*2*Math.atan(1/q.projectionMatrix.elements[5]),q.zoom=1)}this.getCamera=function(){return T},this.getFoveation=function(){if(!(m===null&&u===null))return o},this.setFoveation=function(q){o=q,m!==null&&(m.fixedFoveation=q),u!==null&&u.fixedFoveation!==void 0&&(u.fixedFoveation=q)},this.hasDepthSensing=function(){return g.texture!==null},this.getDepthSensingMesh=function(){return g.getMesh(T)},this.getCameraTexture=function(q){return h[q]};let Ne=null;function Se(q,K){if(l=K.getViewerPose(c||r),f=K,l!==null){let oe=l.views;u!==null&&(e.setRenderTargetFramebuffer(b,u.framebuffer),e.setRenderTarget(b));let Me=!1;oe.length!==T.cameras.length&&(T.cameras.length=0,Me=!0);for(let Q=0;Q<oe.length;Q++){let it=oe[Q],Fe=null;if(u!==null)Fe=u.getViewport(it);else{let be=d.getViewSubImage(m,it);Fe=be.viewport,Q===0&&(e.setRenderTargetTextures(b,be.colorTexture,be.depthStencilTexture),e.setRenderTarget(b))}let Qe=D[Q];Qe===void 0&&(Qe=new It,Qe.layers.enable(Q),Qe.viewport=new rt,D[Q]=Qe),Qe.matrix.fromArray(it.transform.matrix),Qe.matrix.decompose(Qe.position,Qe.quaternion,Qe.scale),Qe.projectionMatrix.fromArray(it.projectionMatrix),Qe.projectionMatrixInverse.copy(Qe.projectionMatrix).invert(),Qe.viewport.set(Fe.x,Fe.y,Fe.width,Fe.height),Q===0&&(T.matrix.copy(Qe.matrix),T.matrix.decompose(T.position,T.quaternion,T.scale)),Me===!0&&T.cameras.push(Qe)}let me=a.enabledFeatures;if(me&&me.includes("depth-sensing")&&a.depthUsage=="gpu-optimized"&&p){d=i.getBinding();let Q=d.getDepthInformation(oe[0]);Q&&Q.isValid&&Q.texture&&g.init(Q,a.renderState)}if(me&&me.includes("camera-access")&&p){e.state.unbindTexture(),d=i.getBinding();for(let Q=0;Q<oe.length;Q++){let it=oe[Q].camera;if(it){let Fe=h[it];Fe||(Fe=new Zn,h[it]=Fe);let Qe=d.getCameraImage(it);Fe.sourceTexture=Qe}}}}for(let oe=0;oe<C.length;oe++){let Me=M[oe],me=C[oe];Me!==null&&me!==void 0&&me.update(Me,K,c||r)}Ne&&Ne(q,K),K.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:K}),f=null}let fe=new sh;fe.setAnimationLoop(Se),this.setAnimationLoop=function(q){Ne=q},this.dispose=function(){}}},Yi=new qt,$g=new je;function ep(n,e){function t(g,h){g.matrixAutoUpdate===!0&&g.updateMatrix(),h.value.copy(g.matrix)}function i(g,h){h.color.getRGB(g.fogColor.value,RA(n)),h.isFog?(g.fogNear.value=h.near,g.fogFar.value=h.far):h.isFogExp2&&(g.fogDensity.value=h.density)}function a(g,h,I,E,b){h.isMeshBasicMaterial||h.isMeshLambertMaterial?s(g,h):h.isMeshToonMaterial?(s(g,h),d(g,h)):h.isMeshPhongMaterial?(s(g,h),l(g,h)):h.isMeshStandardMaterial?(s(g,h),m(g,h),h.isMeshPhysicalMaterial&&u(g,h,b)):h.isMeshMatcapMaterial?(s(g,h),f(g,h)):h.isMeshDepthMaterial?s(g,h):h.isMeshDistanceMaterial?(s(g,h),p(g,h)):h.isMeshNormalMaterial?s(g,h):h.isLineBasicMaterial?(r(g,h),h.isLineDashedMaterial&&A(g,h)):h.isPointsMaterial?o(g,h,I,E):h.isSpriteMaterial?c(g,h):h.isShadowMaterial?(g.color.value.copy(h.color),g.opacity.value=h.opacity):h.isShaderMaterial&&(h.uniformsNeedUpdate=!1)}function s(g,h){g.opacity.value=h.opacity,h.color&&g.diffuse.value.copy(h.color),h.emissive&&g.emissive.value.copy(h.emissive).multiplyScalar(h.emissiveIntensity),h.map&&(g.map.value=h.map,t(h.map,g.mapTransform)),h.alphaMap&&(g.alphaMap.value=h.alphaMap,t(h.alphaMap,g.alphaMapTransform)),h.bumpMap&&(g.bumpMap.value=h.bumpMap,t(h.bumpMap,g.bumpMapTransform),g.bumpScale.value=h.bumpScale,h.side===Bt&&(g.bumpScale.value*=-1)),h.normalMap&&(g.normalMap.value=h.normalMap,t(h.normalMap,g.normalMapTransform),g.normalScale.value.copy(h.normalScale),h.side===Bt&&g.normalScale.value.negate()),h.displacementMap&&(g.displacementMap.value=h.displacementMap,t(h.displacementMap,g.displacementMapTransform),g.displacementScale.value=h.displacementScale,g.displacementBias.value=h.displacementBias),h.emissiveMap&&(g.emissiveMap.value=h.emissiveMap,t(h.emissiveMap,g.emissiveMapTransform)),h.specularMap&&(g.specularMap.value=h.specularMap,t(h.specularMap,g.specularMapTransform)),h.alphaTest>0&&(g.alphaTest.value=h.alphaTest);let I=e.get(h),E=I.envMap,b=I.envMapRotation;E&&(g.envMap.value=E,Yi.copy(b),Yi.x*=-1,Yi.y*=-1,Yi.z*=-1,E.isCubeTexture&&E.isRenderTargetTexture===!1&&(Yi.y*=-1,Yi.z*=-1),g.envMapRotation.value.setFromMatrix4($g.makeRotationFromEuler(Yi)),g.flipEnvMap.value=E.isCubeTexture&&E.isRenderTargetTexture===!1?-1:1,g.reflectivity.value=h.reflectivity,g.ior.value=h.ior,g.refractionRatio.value=h.refractionRatio),h.lightMap&&(g.lightMap.value=h.lightMap,g.lightMapIntensity.value=h.lightMapIntensity,t(h.lightMap,g.lightMapTransform)),h.aoMap&&(g.aoMap.value=h.aoMap,g.aoMapIntensity.value=h.aoMapIntensity,t(h.aoMap,g.aoMapTransform))}function r(g,h){g.diffuse.value.copy(h.color),g.opacity.value=h.opacity,h.map&&(g.map.value=h.map,t(h.map,g.mapTransform))}function A(g,h){g.dashSize.value=h.dashSize,g.totalSize.value=h.dashSize+h.gapSize,g.scale.value=h.scale}function o(g,h,I,E){g.diffuse.value.copy(h.color),g.opacity.value=h.opacity,g.size.value=h.size*I,g.scale.value=E*.5,h.map&&(g.map.value=h.map,t(h.map,g.uvTransform)),h.alphaMap&&(g.alphaMap.value=h.alphaMap,t(h.alphaMap,g.alphaMapTransform)),h.alphaTest>0&&(g.alphaTest.value=h.alphaTest)}function c(g,h){g.diffuse.value.copy(h.color),g.opacity.value=h.opacity,g.rotation.value=h.rotation,h.map&&(g.map.value=h.map,t(h.map,g.mapTransform)),h.alphaMap&&(g.alphaMap.value=h.alphaMap,t(h.alphaMap,g.alphaMapTransform)),h.alphaTest>0&&(g.alphaTest.value=h.alphaTest)}function l(g,h){g.specular.value.copy(h.specular),g.shininess.value=Math.max(h.shininess,1e-4)}function d(g,h){h.gradientMap&&(g.gradientMap.value=h.gradientMap)}function m(g,h){g.metalness.value=h.metalness,h.metalnessMap&&(g.metalnessMap.value=h.metalnessMap,t(h.metalnessMap,g.metalnessMapTransform)),g.roughness.value=h.roughness,h.roughnessMap&&(g.roughnessMap.value=h.roughnessMap,t(h.roughnessMap,g.roughnessMapTransform)),h.envMap&&(g.envMapIntensity.value=h.envMapIntensity)}function u(g,h,I){g.ior.value=h.ior,h.sheen>0&&(g.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),g.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(g.sheenColorMap.value=h.sheenColorMap,t(h.sheenColorMap,g.sheenColorMapTransform)),h.sheenRoughnessMap&&(g.sheenRoughnessMap.value=h.sheenRoughnessMap,t(h.sheenRoughnessMap,g.sheenRoughnessMapTransform))),h.clearcoat>0&&(g.clearcoat.value=h.clearcoat,g.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(g.clearcoatMap.value=h.clearcoatMap,t(h.clearcoatMap,g.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(g.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,t(h.clearcoatRoughnessMap,g.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(g.clearcoatNormalMap.value=h.clearcoatNormalMap,t(h.clearcoatNormalMap,g.clearcoatNormalMapTransform),g.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===Bt&&g.clearcoatNormalScale.value.negate())),h.dispersion>0&&(g.dispersion.value=h.dispersion),h.iridescence>0&&(g.iridescence.value=h.iridescence,g.iridescenceIOR.value=h.iridescenceIOR,g.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],g.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(g.iridescenceMap.value=h.iridescenceMap,t(h.iridescenceMap,g.iridescenceMapTransform)),h.iridescenceThicknessMap&&(g.iridescenceThicknessMap.value=h.iridescenceThicknessMap,t(h.iridescenceThicknessMap,g.iridescenceThicknessMapTransform))),h.transmission>0&&(g.transmission.value=h.transmission,g.transmissionSamplerMap.value=I.texture,g.transmissionSamplerSize.value.set(I.width,I.height),h.transmissionMap&&(g.transmissionMap.value=h.transmissionMap,t(h.transmissionMap,g.transmissionMapTransform)),g.thickness.value=h.thickness,h.thicknessMap&&(g.thicknessMap.value=h.thicknessMap,t(h.thicknessMap,g.thicknessMapTransform)),g.attenuationDistance.value=h.attenuationDistance,g.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(g.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(g.anisotropyMap.value=h.anisotropyMap,t(h.anisotropyMap,g.anisotropyMapTransform))),g.specularIntensity.value=h.specularIntensity,g.specularColor.value.copy(h.specularColor),h.specularColorMap&&(g.specularColorMap.value=h.specularColorMap,t(h.specularColorMap,g.specularColorMapTransform)),h.specularIntensityMap&&(g.specularIntensityMap.value=h.specularIntensityMap,t(h.specularIntensityMap,g.specularIntensityMapTransform))}function f(g,h){h.matcap&&(g.matcap.value=h.matcap)}function p(g,h){let I=e.get(h).light;g.referencePosition.value.setFromMatrixPosition(I.matrixWorld),g.nearDistance.value=I.shadow.camera.near,g.farDistance.value=I.shadow.camera.far}return{refreshFogUniforms:i,refreshMaterialUniforms:a}}function tp(n,e,t,i){let a={},s={},r=[],A=n.getParameter(n.MAX_UNIFORM_BUFFER_BINDINGS);function o(I,E){let b=E.program;i.uniformBlockBinding(I,b)}function c(I,E){let b=a[I.id];b===void 0&&(f(I),b=l(I),a[I.id]=b,I.addEventListener("dispose",g));let C=E.program;i.updateUBOMapping(I,C);let M=e.render.frame;s[I.id]!==M&&(m(I),s[I.id]=M)}function l(I){let E=d();I.__bindingPointIndex=E;let b=n.createBuffer(),C=I.__size,M=I.usage;return n.bindBuffer(n.UNIFORM_BUFFER,b),n.bufferData(n.UNIFORM_BUFFER,C,M),n.bindBuffer(n.UNIFORM_BUFFER,null),n.bindBufferBase(n.UNIFORM_BUFFER,E,b),b}function d(){for(let I=0;I<A;I++)if(r.indexOf(I)===-1)return r.push(I),I;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function m(I){let E=a[I.id],b=I.uniforms,C=I.__cache;n.bindBuffer(n.UNIFORM_BUFFER,E);for(let M=0,v=b.length;M<v;M++){let w=Array.isArray(b[M])?b[M]:[b[M]];for(let B=0,x=w.length;B<x;B++){let D=w[B];if(u(D,M,B,C)===!0){let T=D.__offset,P=Array.isArray(D.value)?D.value:[D.value],O=0;for(let G=0;G<P.length;G++){let k=P[G],J=p(k);typeof k=="number"||typeof k=="boolean"?(D.__data[0]=k,n.bufferSubData(n.UNIFORM_BUFFER,T+O,D.__data)):k.isMatrix3?(D.__data[0]=k.elements[0],D.__data[1]=k.elements[1],D.__data[2]=k.elements[2],D.__data[3]=0,D.__data[4]=k.elements[3],D.__data[5]=k.elements[4],D.__data[6]=k.elements[5],D.__data[7]=0,D.__data[8]=k.elements[6],D.__data[9]=k.elements[7],D.__data[10]=k.elements[8],D.__data[11]=0):(k.toArray(D.__data,O),O+=J.storage/Float32Array.BYTES_PER_ELEMENT)}n.bufferSubData(n.UNIFORM_BUFFER,T,D.__data)}}}n.bindBuffer(n.UNIFORM_BUFFER,null)}function u(I,E,b,C){let M=I.value,v=E+"_"+b;if(C[v]===void 0)return typeof M=="number"||typeof M=="boolean"?C[v]=M:C[v]=M.clone(),!0;{let w=C[v];if(typeof M=="number"||typeof M=="boolean"){if(w!==M)return C[v]=M,!0}else if(w.equals(M)===!1)return w.copy(M),!0}return!1}function f(I){let E=I.uniforms,b=0,C=16;for(let v=0,w=E.length;v<w;v++){let B=Array.isArray(E[v])?E[v]:[E[v]];for(let x=0,D=B.length;x<D;x++){let T=B[x],P=Array.isArray(T.value)?T.value:[T.value];for(let O=0,G=P.length;O<G;O++){let k=P[O],J=p(k),H=b%C,X=H%J.boundary,ne=H+X;b+=X,ne!==0&&C-ne<J.storage&&(b+=C-ne),T.__data=new Float32Array(J.storage/Float32Array.BYTES_PER_ELEMENT),T.__offset=b,b+=J.storage}}}let M=b%C;return M>0&&(b+=C-M),I.__size=b,I.__cache={},this}function p(I){let E={boundary:0,storage:0};return typeof I=="number"||typeof I=="boolean"?(E.boundary=4,E.storage=4):I.isVector2?(E.boundary=8,E.storage=8):I.isVector3||I.isColor?(E.boundary=16,E.storage=12):I.isVector4?(E.boundary=16,E.storage=16):I.isMatrix3?(E.boundary=48,E.storage=48):I.isMatrix4?(E.boundary=64,E.storage=64):I.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",I),E}function g(I){let E=I.target;E.removeEventListener("dispose",g);let b=r.indexOf(E.__bindingPointIndex);r.splice(b,1),n.deleteBuffer(a[E.id]),delete a[E.id],delete s[E.id]}function h(){for(let I in a)n.deleteBuffer(a[I]);r=[],a={},s={}}return{bind:o,update:c,dispose:h}}var ah=class{constructor(e={}){let{canvas:t=Dc(),context:i=null,depth:a=!0,stencil:s=!1,alpha:r=!1,antialias:A=!1,premultipliedAlpha:o=!0,preserveDrawingBuffer:c=!1,powerPreference:l="default",failIfMajorPerformanceCaveat:d=!1,reversedDepthBuffer:m=!1}=e;this.isWebGLRenderer=!0;let u;if(i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");u=i.getContextAttributes().alpha}else u=r;let f=new Uint32Array(4),p=new Int32Array(4),g=null,h=null,I=[],E=[];this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=gi,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let b=this,C=!1;this._outputColorSpace=Dt;let M=0,v=0,w=null,B=-1,x=null,D=new rt,T=new rt,P=null,O=new Le(0),G=0,k=t.width,J=t.height,H=1,X=null,ne=null,he=new rt(0,0,k,J),ue=new rt(0,0,k,J),Ne=!1,Se=new yn,fe=!1,q=!1,K=new je,oe=new F,Me=new rt,me={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Ge=!1;function gt(){return w===null?H:1}let Q=i;function it(S,U){return t.getContext(S,U)}try{let S={alpha:!0,depth:a,stencil:s,antialias:A,premultipliedAlpha:o,preserveDrawingBuffer:c,powerPreference:l,failIfMajorPerformanceCaveat:d};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"180"}`),t.addEventListener("webglcontextlost",se,!1),t.addEventListener("webglcontextrestored",ge,!1),t.addEventListener("webglcontextcreationerror",$,!1),Q===null){let U="webgl2";if(Q=it(U,S),Q===null)throw it(U)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(S){throw console.error("THREE.WebGLRenderer: "+S.message),S}let Fe,Qe,be,nt,Ee,ke,dt,ot,_,y,L,W,Z,j,xe,ae,Ce,ye,te,le,De,Be,Ae,Pe;function R(){Fe=new bu(Q),Fe.init(),Be=new Yg(Q,Fe),Qe=new du(Q,Fe,e,Be),be=new Kg(Q,Fe),Qe.reversedDepthBuffer&&m&&be.buffers.depth.setReversed(!0),nt=new yu(Q),Ee=new Ug,ke=new Jg(Q,Fe,be,Ee,Qe,Be,nt),dt=new uu(b),ot=new Iu(b),_=new vl(Q),Ae=new hu(Q,_),y=new Eu(Q,_,nt,Ae),L=new xu(Q,y,_,nt),te=new Bu(Q,Qe,ke),ae=new fu(Ee),W=new Fg(b,dt,ot,Fe,Qe,Ae,ae),Z=new ep(b,Ee),j=new Pg,xe=new zg(Fe),ye=new cu(b,dt,ot,be,L,u,o),Ce=new jg(b,L,Qe),Pe=new tp(Q,nt,Qe,be),le=new lu(Q,Fe,nt),De=new Cu(Q,Fe,nt),nt.programs=W.programs,b.capabilities=Qe,b.extensions=Fe,b.properties=Ee,b.renderLists=j,b.shadowMap=Ce,b.state=be,b.info=nt}R();let ie=new YA(b,Q);this.xr=ie,this.getContext=function(){return Q},this.getContextAttributes=function(){return Q.getContextAttributes()},this.forceContextLoss=function(){let S=Fe.get("WEBGL_lose_context");S&&S.loseContext()},this.forceContextRestore=function(){let S=Fe.get("WEBGL_lose_context");S&&S.restoreContext()},this.getPixelRatio=function(){return H},this.setPixelRatio=function(S){S!==void 0&&(H=S,this.setSize(k,J,!1))},this.getSize=function(S){return S.set(k,J)},this.setSize=function(S,U,z=!0){if(ie.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}k=S,J=U,t.width=Math.floor(S*H),t.height=Math.floor(U*H),z===!0&&(t.style.width=S+"px",t.style.height=U+"px"),this.setViewport(0,0,S,U)},this.getDrawingBufferSize=function(S){return S.set(k*H,J*H).floor()},this.setDrawingBufferSize=function(S,U,z){k=S,J=U,H=z,t.width=Math.floor(S*z),t.height=Math.floor(U*z),this.setViewport(0,0,S,U)},this.getCurrentViewport=function(S){return S.copy(D)},this.getViewport=function(S){return S.copy(he)},this.setViewport=function(S,U,z,V){S.isVector4?he.set(S.x,S.y,S.z,S.w):he.set(S,U,z,V),be.viewport(D.copy(he).multiplyScalar(H).round())},this.getScissor=function(S){return S.copy(ue)},this.setScissor=function(S,U,z,V){S.isVector4?ue.set(S.x,S.y,S.z,S.w):ue.set(S,U,z,V),be.scissor(T.copy(ue).multiplyScalar(H).round())},this.getScissorTest=function(){return Ne},this.setScissorTest=function(S){be.setScissorTest(Ne=S)},this.setOpaqueSort=function(S){X=S},this.setTransparentSort=function(S){ne=S},this.getClearColor=function(S){return S.copy(ye.getClearColor())},this.setClearColor=function(){ye.setClearColor(...arguments)},this.getClearAlpha=function(){return ye.getClearAlpha()},this.setClearAlpha=function(){ye.setClearAlpha(...arguments)},this.clear=function(S=!0,U=!0,z=!0){let V=0;if(S){let N=!1;if(w!==null){let ee=w.texture.format;N=ee===vs||ee===Ss||ee===Ms}if(N){let ee=w.texture.type,ce=ee===Wt||ee===Qi||ee===Bn||ee===Mn||ee===Bs||ee===xs,pe=ye.getClearColor(),de=ye.getClearAlpha(),_e=pe.r,Te=pe.g,ve=pe.b;ce?(f[0]=_e,f[1]=Te,f[2]=ve,f[3]=de,Q.clearBufferuiv(Q.COLOR,0,f)):(p[0]=_e,p[1]=Te,p[2]=ve,p[3]=de,Q.clearBufferiv(Q.COLOR,0,p))}else V|=Q.COLOR_BUFFER_BIT}U&&(V|=Q.DEPTH_BUFFER_BIT),z&&(V|=Q.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),Q.clear(V)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){t.removeEventListener("webglcontextlost",se,!1),t.removeEventListener("webglcontextrestored",ge,!1),t.removeEventListener("webglcontextcreationerror",$,!1),ye.dispose(),j.dispose(),xe.dispose(),Ee.dispose(),dt.dispose(),ot.dispose(),L.dispose(),Ae.dispose(),Pe.dispose(),W.dispose(),ie.dispose(),ie.removeEventListener("sessionstart",Yt),ie.removeEventListener("sessionend",oo),Ri.stop()};function se(S){S.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),C=!0}function ge(){console.log("THREE.WebGLRenderer: Context Restored."),C=!1;let S=nt.autoReset,U=Ce.enabled,z=Ce.autoUpdate,V=Ce.needsUpdate,N=Ce.type;R(),nt.autoReset=S,Ce.enabled=U,Ce.autoUpdate=z,Ce.needsUpdate=V,Ce.type=N}function $(S){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",S.statusMessage)}function Y(S){let U=S.target;U.removeEventListener("dispose",Y),Ie(U)}function Ie(S){Re(S),Ee.remove(S)}function Re(S){let U=Ee.get(S).programs;U!==void 0&&(U.forEach(function(z){W.releaseProgram(z)}),S.isShaderMaterial&&W.releaseShaderCache(S))}this.renderBufferDirect=function(S,U,z,V,N,ee){U===null&&(U=me);let ce=N.isMesh&&N.matrixWorld.determinant()<0,pe=Bh(S,U,z,V,N);be.setMaterial(V,ce);let de=z.index,_e=1;if(V.wireframe===!0){if(de=y.getWireframeAttribute(z),de===void 0)return;_e=2}let Te=z.drawRange,ve=z.attributes.position,Ve=Te.start*_e,Xe=(Te.start+Te.count)*_e;ee!==null&&(Ve=Math.max(Ve,ee.start*_e),Xe=Math.min(Xe,(ee.start+ee.count)*_e)),de!==null?(Ve=Math.max(Ve,0),Xe=Math.min(Xe,de.count)):ve!=null&&(Ve=Math.max(Ve,0),Xe=Math.min(Xe,ve.count));let At=Xe-Ve;if(At<0||At===1/0)return;Ae.setup(N,V,pe,z,de);let et,Ze=le;if(de!==null&&(et=_.get(de),Ze=De,Ze.setIndex(et)),N.isMesh)V.wireframe===!0?(be.setLineWidth(V.wireframeLinewidth*gt()),Ze.setMode(Q.LINES)):Ze.setMode(Q.TRIANGLES);else if(N.isLine){let we=V.linewidth;we===void 0&&(we=1),be.setLineWidth(we*gt()),N.isLineSegments?Ze.setMode(Q.LINES):N.isLineLoop?Ze.setMode(Q.LINE_LOOP):Ze.setMode(Q.LINE_STRIP)}else N.isPoints?Ze.setMode(Q.POINTS):N.isSprite&&Ze.setMode(Q.TRIANGLES);if(N.isBatchedMesh)if(N._multiDrawInstances!==null)mn("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),Ze.renderMultiDrawInstances(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount,N._multiDrawInstances);else if(Fe.get("WEBGL_multi_draw"))Ze.renderMultiDraw(N._multiDrawStarts,N._multiDrawCounts,N._multiDrawCount);else{let we=N._multiDrawStarts,at=N._multiDrawCounts,We=N._multiDrawCount,St=de?_.get(de).bytesPerElement:1,$i=Ee.get(V).currentProgram.getUniforms();for(let vt=0;vt<We;vt++)$i.setValue(Q,"_gl_DrawID",vt),Ze.render(we[vt]/St,at[vt])}else if(N.isInstancedMesh)Ze.renderInstances(Ve,At,N.count);else if(z.isInstancedBufferGeometry){let we=z._maxInstanceCount!==void 0?z._maxInstanceCount:1/0,at=Math.min(z.instanceCount,we);Ze.renderInstances(Ve,At,at)}else Ze.render(Ve,At)};function $e(S,U,z){S.transparent===!0&&S.side===ii&&S.forceSinglePass===!1?(S.side=Bt,S.needsUpdate=!0,ua(S,U,z),S.side=di,S.needsUpdate=!0,ua(S,U,z),S.side=ii):ua(S,U,z)}this.compile=function(S,U,z=null){z===null&&(z=S),h=xe.get(z),h.init(U),E.push(h),z.traverseVisible(function(N){N.isLight&&N.layers.test(U.layers)&&(h.pushLight(N),N.castShadow&&h.pushShadow(N))}),S!==z&&S.traverseVisible(function(N){N.isLight&&N.layers.test(U.layers)&&(h.pushLight(N),N.castShadow&&h.pushShadow(N))}),h.setupLights();let V=new Set;return S.traverse(function(N){if(!(N.isMesh||N.isPoints||N.isLine||N.isSprite))return;let ee=N.material;if(ee)if(Array.isArray(ee))for(let ce=0;ce<ee.length;ce++){let pe=ee[ce];$e(pe,z,N),V.add(pe)}else $e(ee,z,N),V.add(ee)}),h=E.pop(),V},this.compileAsync=function(S,U,z=null){let V=this.compile(S,U,z);return new Promise(N=>{function ee(){if(V.forEach(function(ce){Ee.get(ce).currentProgram.isReady()&&V.delete(ce)}),V.size===0){N(S);return}setTimeout(ee,10)}Fe.get("KHR_parallel_shader_compile")!==null?ee():setTimeout(ee,10)})};let Ke=null;function si(S){Ke&&Ke(S)}function Yt(){Ri.stop()}function oo(){Ri.start()}let Ri=new sh;Ri.setAnimationLoop(si),typeof self<"u"&&Ri.setContext(self),this.setAnimationLoop=function(S){Ke=S,ie.setAnimationLoop(S),S===null?Ri.stop():Ri.start()},ie.addEventListener("sessionstart",Yt),ie.addEventListener("sessionend",oo),this.render=function(S,U){if(U!==void 0&&U.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(C===!0)return;if(S.matrixWorldAutoUpdate===!0&&S.updateMatrixWorld(),U.parent===null&&U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),ie.enabled===!0&&ie.isPresenting===!0&&(ie.cameraAutoUpdate===!0&&ie.updateCamera(U),U=ie.getCamera()),S.isScene===!0&&S.onBeforeRender(b,S,U,w),h=xe.get(S,E.length),h.init(U),E.push(h),K.multiplyMatrices(U.projectionMatrix,U.matrixWorldInverse),Se.setFromProjectionMatrix(K,zt,U.reversedDepth),q=this.localClippingEnabled,fe=ae.init(this.clippingPlanes,q),g=j.get(S,I.length),g.init(),I.push(g),ie.enabled===!0&&ie.isPresenting===!0){let ee=b.xr.getDepthSensingMesh();ee!==null&&gr(ee,U,-1/0,b.sortObjects)}gr(S,U,0,b.sortObjects),g.finish(),b.sortObjects===!0&&g.sort(X,ne),Ge=ie.enabled===!1||ie.isPresenting===!1||ie.hasDepthSensing()===!1,Ge&&ye.addToRenderList(g,S),this.info.render.frame++,fe===!0&&ae.beginShadows();let z=h.state.shadowsArray;Ce.render(z,S,U),fe===!0&&ae.endShadows(),this.info.autoReset===!0&&this.info.reset();let V=g.opaque,N=g.transmissive;if(h.setupLights(),U.isArrayCamera){let ee=U.cameras;if(N.length>0)for(let ce=0,pe=ee.length;ce<pe;ce++){let de=ee[ce];ho(V,N,S,de)}Ge&&ye.render(S);for(let ce=0,pe=ee.length;ce<pe;ce++){let de=ee[ce];co(g,S,de,de.viewport)}}else N.length>0&&ho(V,N,S,U),Ge&&ye.render(S),co(g,S,U);w!==null&&v===0&&(ke.updateMultisampleRenderTarget(w),ke.updateRenderTargetMipmap(w)),S.isScene===!0&&S.onAfterRender(b,S,U),Ae.resetDefaultState(),B=-1,x=null,E.pop(),E.length>0?(h=E[E.length-1],fe===!0&&ae.setGlobalState(b.clippingPlanes,h.state.camera)):h=null,I.pop(),I.length>0?g=I[I.length-1]:g=null};function gr(S,U,z,V){if(S.visible===!1)return;if(S.layers.test(U.layers)){if(S.isGroup)z=S.renderOrder;else if(S.isLOD)S.autoUpdate===!0&&S.update(U);else if(S.isLight)h.pushLight(S),S.castShadow&&h.pushShadow(S);else if(S.isSprite){if(!S.frustumCulled||Se.intersectsSprite(S)){V&&Me.setFromMatrixPosition(S.matrixWorld).applyMatrix4(K);let ce=L.update(S),pe=S.material;pe.visible&&g.push(S,ce,pe,z,Me.z,null)}}else if((S.isMesh||S.isLine||S.isPoints)&&(!S.frustumCulled||Se.intersectsObject(S))){let ce=L.update(S),pe=S.material;if(V&&(S.boundingSphere!==void 0?(S.boundingSphere===null&&S.computeBoundingSphere(),Me.copy(S.boundingSphere.center)):(ce.boundingSphere===null&&ce.computeBoundingSphere(),Me.copy(ce.boundingSphere.center)),Me.applyMatrix4(S.matrixWorld).applyMatrix4(K)),Array.isArray(pe)){let de=ce.groups;for(let _e=0,Te=de.length;_e<Te;_e++){let ve=de[_e],Ve=pe[ve.materialIndex];Ve&&Ve.visible&&g.push(S,ce,Ve,z,Me.z,ve)}}else pe.visible&&g.push(S,ce,pe,z,Me.z,null)}}let ee=S.children;for(let ce=0,pe=ee.length;ce<pe;ce++)gr(ee[ce],U,z,V)}function co(S,U,z,V){let N=S.opaque,ee=S.transmissive,ce=S.transparent;h.setupLightsView(z),fe===!0&&ae.setGlobalState(b.clippingPlanes,z),V&&be.viewport(D.copy(V)),N.length>0&&fa(N,U,z),ee.length>0&&fa(ee,U,z),ce.length>0&&fa(ce,U,z),be.buffers.depth.setTest(!0),be.buffers.depth.setMask(!0),be.buffers.color.setMask(!0),be.setPolygonOffset(!1)}function ho(S,U,z,V){if((z.isScene===!0?z.overrideMaterial:null)!==null)return;h.state.transmissionRenderTarget[V.id]===void 0&&(h.state.transmissionRenderTarget[V.id]=new $t(1,1,{generateMipmaps:!0,type:Fe.has("EXT_color_buffer_half_float")||Fe.has("EXT_color_buffer_float")?xn:Wt,minFilter:Di,samples:4,stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:qe.workingColorSpace}));let ee=h.state.transmissionRenderTarget[V.id],ce=V.viewport||D;ee.setSize(ce.z*b.transmissionResolutionScale,ce.w*b.transmissionResolutionScale);let pe=b.getRenderTarget(),de=b.getActiveCubeFace(),_e=b.getActiveMipmapLevel();b.setRenderTarget(ee),b.getClearColor(O),G=b.getClearAlpha(),G<1&&b.setClearColor(16777215,.5),b.clear(),Ge&&ye.render(z);let Te=b.toneMapping;b.toneMapping=gi;let ve=V.viewport;if(V.viewport!==void 0&&(V.viewport=void 0),h.setupLightsView(V),fe===!0&&ae.setGlobalState(b.clippingPlanes,V),fa(S,z,V),ke.updateMultisampleRenderTarget(ee),ke.updateRenderTargetMipmap(ee),Fe.has("WEBGL_multisampled_render_to_texture")===!1){let Ve=!1;for(let Xe=0,At=U.length;Xe<At;Xe++){let et=U[Xe],Ze=et.object,we=et.geometry,at=et.material,We=et.group;if(at.side===ii&&Ze.layers.test(V.layers)){let St=at.side;at.side=Bt,at.needsUpdate=!0,lo(Ze,z,V,we,at,We),at.side=St,at.needsUpdate=!0,Ve=!0}}Ve===!0&&(ke.updateMultisampleRenderTarget(ee),ke.updateRenderTargetMipmap(ee))}b.setRenderTarget(pe,de,_e),b.setClearColor(O,G),ve!==void 0&&(V.viewport=ve),b.toneMapping=Te}function fa(S,U,z){let V=U.isScene===!0?U.overrideMaterial:null;for(let N=0,ee=S.length;N<ee;N++){let ce=S[N],pe=ce.object,de=ce.geometry,_e=ce.group,Te=ce.material;Te.allowOverride===!0&&V!==null&&(Te=V),pe.layers.test(z.layers)&&lo(pe,U,z,de,Te,_e)}}function lo(S,U,z,V,N,ee){S.onBeforeRender(b,U,z,V,N,ee),S.modelViewMatrix.multiplyMatrices(z.matrixWorldInverse,S.matrixWorld),S.normalMatrix.getNormalMatrix(S.modelViewMatrix),N.onBeforeRender(b,U,z,V,S,ee),N.transparent===!0&&N.side===ii&&N.forceSinglePass===!1?(N.side=Bt,N.needsUpdate=!0,b.renderBufferDirect(z,U,V,N,S,ee),N.side=di,N.needsUpdate=!0,b.renderBufferDirect(z,U,V,N,S,ee),N.side=ii):b.renderBufferDirect(z,U,V,N,S,ee),S.onAfterRender(b,U,z,V,N,ee)}function ua(S,U,z){U.isScene!==!0&&(U=me);let V=Ee.get(S),N=h.state.lights,ee=h.state.shadowsArray,ce=N.state.version,pe=W.getParameters(S,N.state,ee,U,z),de=W.getProgramCacheKey(pe),_e=V.programs;V.environment=S.isMeshStandardMaterial?U.environment:null,V.fog=U.fog,V.envMap=(S.isMeshStandardMaterial?ot:dt).get(S.envMap||V.environment),V.envMapRotation=V.environment!==null&&S.envMap===null?U.environmentRotation:S.envMapRotation,_e===void 0&&(S.addEventListener("dispose",Y),_e=new Map,V.programs=_e);let Te=_e.get(de);if(Te!==void 0){if(V.currentProgram===Te&&V.lightsStateVersion===ce)return uo(S,pe),Te}else pe.uniforms=W.getUniforms(S),S.onBeforeCompile(pe,b),Te=W.acquireProgram(pe,de),_e.set(de,Te),V.uniforms=pe.uniforms;let ve=V.uniforms;return(!S.isShaderMaterial&&!S.isRawShaderMaterial||S.clipping===!0)&&(ve.clippingPlanes=ae.uniform),uo(S,pe),V.needsLights=Mh(S),V.lightsStateVersion=ce,V.needsLights&&(ve.ambientLightColor.value=N.state.ambient,ve.lightProbe.value=N.state.probe,ve.directionalLights.value=N.state.directional,ve.directionalLightShadows.value=N.state.directionalShadow,ve.spotLights.value=N.state.spot,ve.spotLightShadows.value=N.state.spotShadow,ve.rectAreaLights.value=N.state.rectArea,ve.ltc_1.value=N.state.rectAreaLTC1,ve.ltc_2.value=N.state.rectAreaLTC2,ve.pointLights.value=N.state.point,ve.pointLightShadows.value=N.state.pointShadow,ve.hemisphereLights.value=N.state.hemi,ve.directionalShadowMap.value=N.state.directionalShadowMap,ve.directionalShadowMatrix.value=N.state.directionalShadowMatrix,ve.spotShadowMap.value=N.state.spotShadowMap,ve.spotLightMatrix.value=N.state.spotLightMatrix,ve.spotLightMap.value=N.state.spotLightMap,ve.pointShadowMap.value=N.state.pointShadowMap,ve.pointShadowMatrix.value=N.state.pointShadowMatrix),V.currentProgram=Te,V.uniformsList=null,Te}function fo(S){if(S.uniformsList===null){let U=S.currentProgram.getUniforms();S.uniformsList=Dn.seqWithValue(U.seq,S.uniforms)}return S.uniformsList}function uo(S,U){let z=Ee.get(S);z.outputColorSpace=U.outputColorSpace,z.batching=U.batching,z.batchingColor=U.batchingColor,z.instancing=U.instancing,z.instancingColor=U.instancingColor,z.instancingMorph=U.instancingMorph,z.skinning=U.skinning,z.morphTargets=U.morphTargets,z.morphNormals=U.morphNormals,z.morphColors=U.morphColors,z.morphTargetsCount=U.morphTargetsCount,z.numClippingPlanes=U.numClippingPlanes,z.numIntersection=U.numClipIntersection,z.vertexAlphas=U.vertexAlphas,z.vertexTangents=U.vertexTangents,z.toneMapping=U.toneMapping}function Bh(S,U,z,V,N){U.isScene!==!0&&(U=me),ke.resetTextureUnits();let ee=U.fog,ce=V.isMeshStandardMaterial?U.environment:null,pe=w===null?b.outputColorSpace:w.isXRRenderTarget===!0?w.texture.colorSpace:zi,de=(V.isMeshStandardMaterial?ot:dt).get(V.envMap||ce),_e=V.vertexColors===!0&&!!z.attributes.color&&z.attributes.color.itemSize===4,Te=!!z.attributes.tangent&&(!!V.normalMap||V.anisotropy>0),ve=!!z.morphAttributes.position,Ve=!!z.morphAttributes.normal,Xe=!!z.morphAttributes.color,At=gi;V.toneMapped&&(w===null||w.isXRRenderTarget===!0)&&(At=b.toneMapping);let et=z.morphAttributes.position||z.morphAttributes.normal||z.morphAttributes.color,Ze=et!==void 0?et.length:0,we=Ee.get(V),at=h.state.lights;if(fe===!0&&(q===!0||S!==x)){let Ct=S===x&&V.id===B;ae.setState(V,S,Ct)}let We=!1;V.version===we.__version?(we.needsLights&&we.lightsStateVersion!==at.state.version||we.outputColorSpace!==pe||N.isBatchedMesh&&we.batching===!1||!N.isBatchedMesh&&we.batching===!0||N.isBatchedMesh&&we.batchingColor===!0&&N.colorTexture===null||N.isBatchedMesh&&we.batchingColor===!1&&N.colorTexture!==null||N.isInstancedMesh&&we.instancing===!1||!N.isInstancedMesh&&we.instancing===!0||N.isSkinnedMesh&&we.skinning===!1||!N.isSkinnedMesh&&we.skinning===!0||N.isInstancedMesh&&we.instancingColor===!0&&N.instanceColor===null||N.isInstancedMesh&&we.instancingColor===!1&&N.instanceColor!==null||N.isInstancedMesh&&we.instancingMorph===!0&&N.morphTexture===null||N.isInstancedMesh&&we.instancingMorph===!1&&N.morphTexture!==null||we.envMap!==de||V.fog===!0&&we.fog!==ee||we.numClippingPlanes!==void 0&&(we.numClippingPlanes!==ae.numPlanes||we.numIntersection!==ae.numIntersection)||we.vertexAlphas!==_e||we.vertexTangents!==Te||we.morphTargets!==ve||we.morphNormals!==Ve||we.morphColors!==Xe||we.toneMapping!==At||we.morphTargetsCount!==Ze)&&(We=!0):(We=!0,we.__version=V.version);let St=we.currentProgram;We===!0&&(St=ua(V,U,N));let $i=!1,vt=!1,Tn=!1,st=St.getUniforms(),Rt=we.uniforms;if(be.useProgram(St.program)&&($i=!0,vt=!0,Tn=!0),V.id!==B&&(B=V.id,vt=!0),$i||x!==S){be.buffers.depth.getReversed()&&S.reversedDepth!==!0&&(S._reversedDepth=!0,S.updateProjectionMatrix()),st.setValue(Q,"projectionMatrix",S.projectionMatrix),st.setValue(Q,"viewMatrix",S.matrixWorldInverse);let xt=st.map.cameraPosition;xt!==void 0&&xt.setValue(Q,oe.setFromMatrixPosition(S.matrixWorld)),Qe.logarithmicDepthBuffer&&st.setValue(Q,"logDepthBufFC",2/(Math.log(S.far+1)/Math.LN2)),(V.isMeshPhongMaterial||V.isMeshToonMaterial||V.isMeshLambertMaterial||V.isMeshBasicMaterial||V.isMeshStandardMaterial||V.isShaderMaterial)&&st.setValue(Q,"isOrthographic",S.isOrthographicCamera===!0),x!==S&&(x=S,vt=!0,Tn=!0)}if(N.isSkinnedMesh){st.setOptional(Q,N,"bindMatrix"),st.setOptional(Q,N,"bindMatrixInverse");let Ct=N.skeleton;Ct&&(Ct.boneTexture===null&&Ct.computeBoneTexture(),st.setValue(Q,"boneTexture",Ct.boneTexture,ke))}N.isBatchedMesh&&(st.setOptional(Q,N,"batchingTexture"),st.setValue(Q,"batchingTexture",N._matricesTexture,ke),st.setOptional(Q,N,"batchingIdTexture"),st.setValue(Q,"batchingIdTexture",N._indirectTexture,ke),st.setOptional(Q,N,"batchingColorTexture"),N._colorsTexture!==null&&st.setValue(Q,"batchingColorTexture",N._colorsTexture,ke));let Ft=z.morphAttributes;if((Ft.position!==void 0||Ft.normal!==void 0||Ft.color!==void 0)&&te.update(N,z,St),(vt||we.receiveShadow!==N.receiveShadow)&&(we.receiveShadow=N.receiveShadow,st.setValue(Q,"receiveShadow",N.receiveShadow)),V.isMeshGouraudMaterial&&V.envMap!==null&&(Rt.envMap.value=de,Rt.flipEnvMap.value=de.isCubeTexture&&de.isRenderTargetTexture===!1?-1:1),V.isMeshStandardMaterial&&V.envMap===null&&U.environment!==null&&(Rt.envMapIntensity.value=U.environmentIntensity),vt&&(st.setValue(Q,"toneMappingExposure",b.toneMappingExposure),we.needsLights&&xh(Rt,Tn),ee&&V.fog===!0&&Z.refreshFogUniforms(Rt,ee),Z.refreshMaterialUniforms(Rt,V,H,J,h.state.transmissionRenderTarget[S.id]),Dn.upload(Q,fo(we),Rt,ke)),V.isShaderMaterial&&V.uniformsNeedUpdate===!0&&(Dn.upload(Q,fo(we),Rt,ke),V.uniformsNeedUpdate=!1),V.isSpriteMaterial&&st.setValue(Q,"center",N.center),st.setValue(Q,"modelViewMatrix",N.modelViewMatrix),st.setValue(Q,"normalMatrix",N.normalMatrix),st.setValue(Q,"modelMatrix",N.matrixWorld),V.isShaderMaterial||V.isRawShaderMaterial){let Ct=V.uniformsGroups;for(let xt=0,pr=Ct.length;xt<pr;xt++){let Fi=Ct[xt];Pe.update(Fi,St),Pe.bind(Fi,St)}}return St}function xh(S,U){S.ambientLightColor.needsUpdate=U,S.lightProbe.needsUpdate=U,S.directionalLights.needsUpdate=U,S.directionalLightShadows.needsUpdate=U,S.pointLights.needsUpdate=U,S.pointLightShadows.needsUpdate=U,S.spotLights.needsUpdate=U,S.spotLightShadows.needsUpdate=U,S.rectAreaLights.needsUpdate=U,S.hemisphereLights.needsUpdate=U}function Mh(S){return S.isMeshLambertMaterial||S.isMeshToonMaterial||S.isMeshPhongMaterial||S.isMeshStandardMaterial||S.isShadowMaterial||S.isShaderMaterial&&S.lights===!0}this.getActiveCubeFace=function(){return M},this.getActiveMipmapLevel=function(){return v},this.getRenderTarget=function(){return w},this.setRenderTargetTextures=function(S,U,z){let V=Ee.get(S);V.__autoAllocateDepthBuffer=S.resolveDepthBuffer===!1,V.__autoAllocateDepthBuffer===!1&&(V.__useRenderToTexture=!1),Ee.get(S.texture).__webglTexture=U,Ee.get(S.depthTexture).__webglTexture=V.__autoAllocateDepthBuffer?void 0:z,V.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(S,U){let z=Ee.get(S);z.__webglFramebuffer=U,z.__useDefaultFramebuffer=U===void 0};let Sh=Q.createFramebuffer();this.setRenderTarget=function(S,U=0,z=0){w=S,M=U,v=z;let V=!0,N=null,ee=!1,ce=!1;if(S){let de=Ee.get(S);if(de.__useDefaultFramebuffer!==void 0)be.bindFramebuffer(Q.FRAMEBUFFER,null),V=!1;else if(de.__webglFramebuffer===void 0)ke.setupRenderTarget(S);else if(de.__hasExternalTextures)ke.rebindTextures(S,Ee.get(S.texture).__webglTexture,Ee.get(S.depthTexture).__webglTexture);else if(S.depthBuffer){let ve=S.depthTexture;if(de.__boundDepthTexture!==ve){if(ve!==null&&Ee.has(ve)&&(S.width!==ve.image.width||S.height!==ve.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");ke.setupDepthRenderbuffer(S)}}let _e=S.texture;(_e.isData3DTexture||_e.isDataArrayTexture||_e.isCompressedArrayTexture)&&(ce=!0);let Te=Ee.get(S).__webglFramebuffer;S.isWebGLCubeRenderTarget?(Array.isArray(Te[U])?N=Te[U][z]:N=Te[U],ee=!0):S.samples>0&&ke.useMultisampledRTT(S)===!1?N=Ee.get(S).__webglMultisampledFramebuffer:Array.isArray(Te)?N=Te[z]:N=Te,D.copy(S.viewport),T.copy(S.scissor),P=S.scissorTest}else D.copy(he).multiplyScalar(H).floor(),T.copy(ue).multiplyScalar(H).floor(),P=Ne;if(z!==0&&(N=Sh),be.bindFramebuffer(Q.FRAMEBUFFER,N)&&V&&be.drawBuffers(S,N),be.viewport(D),be.scissor(T),be.setScissorTest(P),ee){let de=Ee.get(S.texture);Q.framebufferTexture2D(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_CUBE_MAP_POSITIVE_X+U,de.__webglTexture,z)}else if(ce){let de=U;for(let _e=0;_e<S.textures.length;_e++){let Te=Ee.get(S.textures[_e]);Q.framebufferTextureLayer(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0+_e,Te.__webglTexture,z,de)}}else if(S!==null&&z!==0){let de=Ee.get(S.texture);Q.framebufferTexture2D(Q.FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,de.__webglTexture,z)}B=-1},this.readRenderTargetPixels=function(S,U,z,V,N,ee,ce,pe=0){if(!(S&&S.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let de=Ee.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&ce!==void 0&&(de=de[ce]),de){be.bindFramebuffer(Q.FRAMEBUFFER,de);try{let _e=S.textures[pe],Te=_e.format,ve=_e.type;if(!Qe.textureFormatReadable(Te)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Qe.textureTypeReadable(ve)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}U>=0&&U<=S.width-V&&z>=0&&z<=S.height-N&&(S.textures.length>1&&Q.readBuffer(Q.COLOR_ATTACHMENT0+pe),Q.readPixels(U,z,V,N,Be.convert(Te),Be.convert(ve),ee))}finally{let _e=w!==null?Ee.get(w).__webglFramebuffer:null;be.bindFramebuffer(Q.FRAMEBUFFER,_e)}}},this.readRenderTargetPixelsAsync=async function(S,U,z,V,N,ee,ce,pe=0){if(!(S&&S.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let de=Ee.get(S).__webglFramebuffer;if(S.isWebGLCubeRenderTarget&&ce!==void 0&&(de=de[ce]),de)if(U>=0&&U<=S.width-V&&z>=0&&z<=S.height-N){be.bindFramebuffer(Q.FRAMEBUFFER,de);let _e=S.textures[pe],Te=_e.format,ve=_e.type;if(!Qe.textureFormatReadable(Te))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Qe.textureTypeReadable(ve))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ve=Q.createBuffer();Q.bindBuffer(Q.PIXEL_PACK_BUFFER,Ve),Q.bufferData(Q.PIXEL_PACK_BUFFER,ee.byteLength,Q.STREAM_READ),S.textures.length>1&&Q.readBuffer(Q.COLOR_ATTACHMENT0+pe),Q.readPixels(U,z,V,N,Be.convert(Te),Be.convert(ve),0);let Xe=w!==null?Ee.get(w).__webglFramebuffer:null;be.bindFramebuffer(Q.FRAMEBUFFER,Xe);let At=Q.fenceSync(Q.SYNC_GPU_COMMANDS_COMPLETE,0);return Q.flush(),await Qc(Q,At,4),Q.bindBuffer(Q.PIXEL_PACK_BUFFER,Ve),Q.getBufferSubData(Q.PIXEL_PACK_BUFFER,0,ee),Q.deleteBuffer(Ve),Q.deleteSync(At),ee}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(S,U=null,z=0){let V=Math.pow(2,-z),N=Math.floor(S.image.width*V),ee=Math.floor(S.image.height*V),ce=U!==null?U.x:0,pe=U!==null?U.y:0;ke.setTexture2D(S,0),Q.copyTexSubImage2D(Q.TEXTURE_2D,z,0,0,ce,pe,N,ee),be.unbindTexture()};let vh=Q.createFramebuffer(),wh=Q.createFramebuffer();this.copyTextureToTexture=function(S,U,z=null,V=null,N=0,ee=null){ee===null&&(N!==0?(mn("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),ee=N,N=0):ee=0);let ce,pe,de,_e,Te,ve,Ve,Xe,At,et=S.isCompressedTexture?S.mipmaps[ee]:S.image;if(z!==null)ce=z.max.x-z.min.x,pe=z.max.y-z.min.y,de=z.isBox3?z.max.z-z.min.z:1,_e=z.min.x,Te=z.min.y,ve=z.isBox3?z.min.z:0;else{let Ft=Math.pow(2,-N);ce=Math.floor(et.width*Ft),pe=Math.floor(et.height*Ft),S.isDataArrayTexture?de=et.depth:S.isData3DTexture?de=Math.floor(et.depth*Ft):de=1,_e=0,Te=0,ve=0}V!==null?(Ve=V.x,Xe=V.y,At=V.z):(Ve=0,Xe=0,At=0);let Ze=Be.convert(U.format),we=Be.convert(U.type),at;U.isData3DTexture?(ke.setTexture3D(U,0),at=Q.TEXTURE_3D):U.isDataArrayTexture||U.isCompressedArrayTexture?(ke.setTexture2DArray(U,0),at=Q.TEXTURE_2D_ARRAY):(ke.setTexture2D(U,0),at=Q.TEXTURE_2D),Q.pixelStorei(Q.UNPACK_FLIP_Y_WEBGL,U.flipY),Q.pixelStorei(Q.UNPACK_PREMULTIPLY_ALPHA_WEBGL,U.premultiplyAlpha),Q.pixelStorei(Q.UNPACK_ALIGNMENT,U.unpackAlignment);let We=Q.getParameter(Q.UNPACK_ROW_LENGTH),St=Q.getParameter(Q.UNPACK_IMAGE_HEIGHT),$i=Q.getParameter(Q.UNPACK_SKIP_PIXELS),vt=Q.getParameter(Q.UNPACK_SKIP_ROWS),Tn=Q.getParameter(Q.UNPACK_SKIP_IMAGES);Q.pixelStorei(Q.UNPACK_ROW_LENGTH,et.width),Q.pixelStorei(Q.UNPACK_IMAGE_HEIGHT,et.height),Q.pixelStorei(Q.UNPACK_SKIP_PIXELS,_e),Q.pixelStorei(Q.UNPACK_SKIP_ROWS,Te),Q.pixelStorei(Q.UNPACK_SKIP_IMAGES,ve);let st=S.isDataArrayTexture||S.isData3DTexture,Rt=U.isDataArrayTexture||U.isData3DTexture;if(S.isDepthTexture){let Ft=Ee.get(S),Ct=Ee.get(U),xt=Ee.get(Ft.__renderTarget),pr=Ee.get(Ct.__renderTarget);be.bindFramebuffer(Q.READ_FRAMEBUFFER,xt.__webglFramebuffer),be.bindFramebuffer(Q.DRAW_FRAMEBUFFER,pr.__webglFramebuffer);for(let Fi=0;Fi<de;Fi++)st&&(Q.framebufferTextureLayer(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Ee.get(S).__webglTexture,N,ve+Fi),Q.framebufferTextureLayer(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Ee.get(U).__webglTexture,ee,At+Fi)),Q.blitFramebuffer(_e,Te,ce,pe,Ve,Xe,ce,pe,Q.DEPTH_BUFFER_BIT,Q.NEAREST);be.bindFramebuffer(Q.READ_FRAMEBUFFER,null),be.bindFramebuffer(Q.DRAW_FRAMEBUFFER,null)}else if(N!==0||S.isRenderTargetTexture||Ee.has(S)){let Ft=Ee.get(S),Ct=Ee.get(U);be.bindFramebuffer(Q.READ_FRAMEBUFFER,vh),be.bindFramebuffer(Q.DRAW_FRAMEBUFFER,wh);for(let xt=0;xt<de;xt++)st?Q.framebufferTextureLayer(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Ft.__webglTexture,N,ve+xt):Q.framebufferTexture2D(Q.READ_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,Ft.__webglTexture,N),Rt?Q.framebufferTextureLayer(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Ct.__webglTexture,ee,At+xt):Q.framebufferTexture2D(Q.DRAW_FRAMEBUFFER,Q.COLOR_ATTACHMENT0,Q.TEXTURE_2D,Ct.__webglTexture,ee),N!==0?Q.blitFramebuffer(_e,Te,ce,pe,Ve,Xe,ce,pe,Q.COLOR_BUFFER_BIT,Q.NEAREST):Rt?Q.copyTexSubImage3D(at,ee,Ve,Xe,At+xt,_e,Te,ce,pe):Q.copyTexSubImage2D(at,ee,Ve,Xe,_e,Te,ce,pe);be.bindFramebuffer(Q.READ_FRAMEBUFFER,null),be.bindFramebuffer(Q.DRAW_FRAMEBUFFER,null)}else Rt?S.isDataTexture||S.isData3DTexture?Q.texSubImage3D(at,ee,Ve,Xe,At,ce,pe,de,Ze,we,et.data):U.isCompressedArrayTexture?Q.compressedTexSubImage3D(at,ee,Ve,Xe,At,ce,pe,de,Ze,et.data):Q.texSubImage3D(at,ee,Ve,Xe,At,ce,pe,de,Ze,we,et):S.isDataTexture?Q.texSubImage2D(Q.TEXTURE_2D,ee,Ve,Xe,ce,pe,Ze,we,et.data):S.isCompressedTexture?Q.compressedTexSubImage2D(Q.TEXTURE_2D,ee,Ve,Xe,et.width,et.height,Ze,et.data):Q.texSubImage2D(Q.TEXTURE_2D,ee,Ve,Xe,ce,pe,Ze,we,et);Q.pixelStorei(Q.UNPACK_ROW_LENGTH,We),Q.pixelStorei(Q.UNPACK_IMAGE_HEIGHT,St),Q.pixelStorei(Q.UNPACK_SKIP_PIXELS,$i),Q.pixelStorei(Q.UNPACK_SKIP_ROWS,vt),Q.pixelStorei(Q.UNPACK_SKIP_IMAGES,Tn),ee===0&&U.generateMipmaps&&Q.generateMipmap(at),be.unbindTexture()},this.initRenderTarget=function(S){Ee.get(S).__webglFramebuffer===void 0&&ke.setupRenderTarget(S)},this.initTexture=function(S){S.isCubeTexture?ke.setTextureCube(S,0):S.isData3DTexture?ke.setTexture3D(S,0):S.isDataArrayTexture||S.isCompressedArrayTexture?ke.setTexture2DArray(S,0):ke.setTexture2D(S,0),be.unbindTexture()},this.resetState=function(){M=0,v=0,w=null,be.reset(),Ae.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return zt}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=qe._getDrawingBufferColorSpace(e),t.unpackColorSpace=qe._getUnpackColorSpace()}};var hh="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IAUgAyIFKwMAIiA5AwAgBCAeICBkaiEEIANBCGoiAyAHRw0ACyADQQhrBSAFCyAGIARBA3RqIgMpAwA3AwAgAyAfOQMAIAQgHiAfZGoiAyABTw0CIAApAwAhJCAAIAAgA0EDdGoiBSkDADcDACAFICQ3AwAgAiADRg0DIAJBACADQQFqIgUgAiADSSIGGyIHayECIAAgB0EDdGohACADIAEgBWsgBhsiAUERTw0ACwsgAUEBTQ0BIABBCGohAwJAIAFBAXEEQCADIQUgACEDDAELIAArAwgiHiAAKwMAIh9jBEAgAEEIaiAfOQMAIAAgHjkDAAsgAEEQaiEFCyABQQJGDQEgACABQQN0aiEHIAVBCGohBgNAIAUrAwAiHyADKwMAIh5jBEAgBSEBAn8DQCABIB45AwAgACAAIANGDQEaIAMiAUEIayICIQMgHyACKwMAIh5jDQALIAJBCGoLIB85AwALIAUrAwgiHyAFKwMAIh5jBEAgBiEBA0ACQCABIB45AwAgACABQQhrIgNGBEAgACEDDAELIAFBEGshAiADIQEgHyACKwMAIh5jDQELCyADIB85AwALIAVBCGohAyAGQRBqIQYgByAFQRBqIgVHDQALDAELAAsPCwALfwICfwN8IANBCE8EQCAAIAAgA0EDdiIDQQV0IgRqIAAgA0E4bCIFaiADEAEhACABIAEgBGogASAFaiADEAEhASACIAIgBGogAiAFaiADEAEhAgsgACACIAEgACsDACIGIAErAwAiB2MiACAHIAIrAwAiCGNzGyAAIAYgCGNzGwu5AwEMfyABKAIAIgIEQCAAKAIMIQogACgCCCEDIAAoAgQhByAAKAIAIQsDQAJ/AkAgBygCACIIBEAgCSALKAIAaigCACIFIAUgCG4iDCAIbGsiBkUNASAFQQFrIgQgAygCACgCAGoiAC0AAA0BIABBAToAACADKAIEKAIAIAJBAnRqIAQ2AgAgASACQQFqIgI2AgAgBygCAAwCCwALIAgLIQACQAJAIAAgBkEBaksEQCAFQQFqIgYgAygCACgCAGoiAC0AAEUNAQsgAiEEDAELIABBAToAACABIAJBAWoiBDYCACADKAIEKAIAIAJBAnRqIAY2AgALAkACQCAFIAhJDQAgBSAHKAIAayICIAMoAgAoAgBqIgAtAAANACAAQQE6AAAgASAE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fHEhACAJ/REhHSACQQRJIQEDQEEAIQoCQCABRQRA/QwAAAAAAQAAAAIAAAADAAAAIRsgACEKA0AgG0EC/asBIB39rgEiHP0bAEGAgID8ezYCACAc/RsBQYCAgPx7NgIAIBz9GwJBgICA/Hs2AgAgHP0bA0GAgID8ezYCACAb/QwEAAAABAAAAAQAAAAEAAAA/a4BIRsgCkEEayIKDQALIAAiCiACRg0BCyACIAprIQsgCSAKQQJ0aiEKA0AgCkGAgID8ezYCACAKQQRqIQogC0EBayILDQALCyAMQQFqIgwgBEcNAAsLC8YhBCN8I38gewF9IwBBwAJrIi8kAAJAIAlFDQAgAUHwA2orAwAhHSABQegDaisDACEeIAFB4ANqKwMAIR8gAUHYA2orAwAhICABQdADaisDACEhIAFByANqKwMAISIgAUHAA2orAwAhESABQbgDaisDACEZIAFBmANqKwMAIRQgAUHwAGorAwAhIyABQegAaisDACEkIAFB4ABqKwMAISUgAUHQAGorAwAhJiABQcgAaisDACEnIAFBQGsrAwAhKCABQTBqKwMAISkgAUEoaisDACEqIAFBIGorAwAhKyABQZADaisDACIL/RQiVf0MAAAAAAAAAAAAAAAAAADwP/3yASJeIAv9IgEhWyACQQRqIUQgAkEEayFFIAFBgANqKwMAIgv8AyIyQQFrIUIgB0EgayFGIABBgJACaiE5IAIgMkECdCJHayFIIFX9DAAAAAAAAABAAAAAAAAACED98gEhWCBV/QwAAAAAAAAYQAAAAAAAABxA/fIBIVkgVf0MAAAAAAAAEEAAAAAAAAAUQP3yASFaIAFBiANqKwMAIhD8A0EBayAybCFJIAFBCGr9CgMAIVUgAUEQav0KAwAhViAQtv0TIVwgAUHoAmorAwC2/RMhXyABQeACaisDALb9EyFgIAFBqAJqKwMAtv0TIWEgAUGgAmorAwC2/RMhYiABQYgCaisDALb9EyFjIAFBgAJqKwMAtv0TIWQgAUHIAWorAwC2/RMhZSABQcABaisDALb9EyFmIAFBqAFqKwMAtv0TIWcgAUGgAWorAwC2/RMhaCABQYgBaisDALb9EyFpIAFBgAFqKwMAtv0TIWogAUGgA2orAwAiECABQagDaisDACIVIBAgAUGwA2orAwAiFqKlIBUgFiAWYSJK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AEEBaiEAIAEgBGoqAgAiEkMAAAAAWw0ACyABIANqIgEqAgAiE0MAAAAAXkUNASASuyAFIBO7omNFDQEgASASOAIAIAJBAWohAgwBCwsgAguKJgQjfwp9BHsJfCMAQbAEayIBJAAgAEEYaisDACAAQSBqKwMAIABBKGorAwAhNCAAQTBqKwMAITUgAEE4aisDACE2IABBQGsrAwAhNyAAQRBqKwMAITggAEEIaisDACE5IAArAwAhOiABQYACakEAQYAC/AsAIAFBAEGAAvwLAPwDIRj8AyEVIDj8AyIOIDn8AyIGbCIRIDr8AyIcbCIDBEAgGCEEIBUhAgNAAkAgAioCACIkQwAAAABdDQACfyAELQAAIgdBA3FBA0cEQCAHQQ9xQQRHDQIgAUGAAmoMAQsgAQtBPyAkQwAAgD6U/AEiDyAPQT9PG0ECdGoiByAHKAIAQQFqNgIACyAEQQFqIQQgAkEEaiECIANBAWsiAw0ACyABKALEASABKALAASABKAK8ASABKAK4ASABKAK0ASABKAKwASABKAKsASABKAKoASABKAKkASABKAKgASABKAKcASABKAKYASABKAKUASABKAKQASABKAKMASABKAKIASABKAKEASABKAKAASABKAJ8IAEoAnggASgCdCABKAJwIAEoAmwgASgCaCABKAJkIAEoAmAgASgCXCABKAJYIAEoAlQgASgCUCABKAJMIAEoAkggASgCRCABKAJAIAEoAjwgASgCOCABKAI0IAEoAjAgASgCLCABKAIoIAEoAiQgASgCICABKAIcIAEoAhggASgCFCABKAIQIAEoAgwgASgCCCABKAIEIAEoAgBqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqIQILAkAgASgC/AEgASgC+AEgASgC9AEgASgC8AEgASgC7AEgASgC6AEgASgC5AEgASgC4AEgASgC3AEgASgC2AEgASgC1AEgASgC0AEgASgCzAEgASgCyAEgAmpqampqampqampqampqIgRFDQAgASgC/AMgASgC+AMgASgC9AMgASgC8AMgASgC7AMgASgC6AMgASgC5AMgASgC4AMgASgC3AMgASgC2AMgASgC1AMgASgC0AMgASgCzAMgASgCyAMgASgCxAMgASgCwAMgASgCvAMgASgCuAMgASgCtAMgASgCsAMgASgCrAMgASgCqAMgASgCpAMgASgCoAMgASgCnAMgASgCmAMgASgClAMgASgCkAMgASgCjAMgASgCiAMgASgChAMgASgCgAMgASgC/AIgASgC+AIgASgC9AIgASgC8AIgASgC7AIgASgC6AIgASgC5AIgASgC4AIgASgC3AIgASgC2AIgASgC1AIgASgC0AIgASgCzAIgASgCyAIgASgCxAIgASgCwAIgASgCvAIgASgCuAIgASgCtAIgASgCsAIgASgCrAIgASgCqAIgASgCpAIgASgCoAIgASgCnAIgASgCmAIgASgClAIgASgCkAIgASgCjAIgASgCiAIgASgChAIgASgCgAJqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqamoiAkUNACACuP0UIS4gBLj9FCEwQQAhAyABIQIgAUGAAmohBAJAA0AgMCAE/QACACIv/f8B/fIBIC4gAv0AAgAiMf3/Af3yAf1LIDAgLyAu/Q0ICQoLDA0ODwABAgMAAQID/f8B/fIBIC4gMSAu/Q0ICQoLDA0ODwABAgMAAQID/f8B/fIB/Uv9DQABAgMICQoLEBESExgZGhsiL0Ef/asBQR/9rAH9Uw0BIARBEGohBCACQRBqIQIgA0EEaiIDQcAARw0AC0GAAiEJDAELIAP9DAQAAAADAAAAAgAAAAEAAAD9DAAAAAAAAAAAAAAAAAAAAAAgL0Ef/asBQR/9rAH9UiIuIC4gLv0NCAkKCwwNDg8AAQIDAAECA/25ASIuIC79GwH9Ef25Af0bAGtBAnRBEGohCQsgAEHIAGogCbg5AwACQAJAIBwEQCA3/AMhHyA2/AMhCyA1/AMhDyAJsyEpIBFBfnEhICARQQFxISEgFSAGQQJ0IhZrIRkgEUECdCEXIBUgFmohGiAOQQFrIAZsIR0gGCETIDT8AyIiIRsDQAJAAkACQAJAAkAgDgRAIAYNAUEAIQIMAwsgBkUNBAwBC0EAIQkgGyENIA8hCCAZIQcgFSEAIBohDANAIAlBAWsgCUEBaiEJIA5JIRJBACECQQAhBANAQajWufMEIQMgAUGo1rnzBDYCoAQgAf0MKGtuTihrbk4oa25OKGtuTv0LBJAEIAH9DChrbk4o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IgUpAwA3AwAgBSABIgUrAwAiKjkDACAEICggKmRqIQQgAUEIaiIBIAlHDQALIAFBCGsFIAULIAAgBEEDdGoiACkDADcDACAAICk5AwAgBCAoIClkaiIAIAZJDQELAAsgAykDACEwIAMgAyAAQQN0aiIBKQMANwMAIAEgMDcDACAAIAdPBEAgACIGIAdLDQEMBAsgAUEIaiEDIAcgAEF/cyIAaiEHIAAgBmohBiABIQgLIApBAWshCiAGQRFPDQALIAZBAU0NASADQQhqIQECQCAGQQFxBEAgASEAIAMhAQwBCyADKwMIIiggAysDACIpYwRAAn8gA0EIaiApOQMAIAMMAAsgKDkDAAsgA0EQaiEACyAGQQJGDQEgAyAGQQN0aiEFIABBCGohCANAIAArAwAiKSABKwMAIihjBEAgACEEAn8DQCAEICg5AwAgAyABIANGDQEaICkgASIEQQhrIgErAwAiKGMNAAsgAUEIagsgKTkDAAsgACsDCCIpIAArAwAiKGMEQCAIIQEDQAJAIAEgKDkDACADIAFBCGsiBEYEQCADIQQMAQsgAUEQayEGIAQhASApIAYrAwAiKGMNAQsLIAQgKTkDAAsgAEEIaiEBIAhBEGohCCAAQRBqIgAgBUcNAAsMAQsgBkH/////AWoiBEEDcSEAIAIrAwAhKEEAIQcCQAJAIARB/////wFxQQFrQQNJBEBBACEFDAELIAJBIGohAUEAIQVBACAEQfz///8BcWshA0ECIQQDQCABKwMAIikgAUEIaysDACIqIAFBEGsrAwAiKyABQRhrKwMAIiwgKCAoICxjIggbIiggKCArYyIKGyIoICggKmMiCRsiKCAoICljIgsbISggBEECaiIHIARBAWogBCAEQQFrIAUgCBsgChsgCRsgCxshBSABQSBqIQEgAyAEQQRqIgRqQQJHDQALIABFDQELIAdBAWohASAHQQN0IAJqQQhqIQQDQCAEKwMAIikgKCAoICljIgMbISggASAFIAMbIQUgAUEBaiEBIARBCGohBCAAQQFrIgANAAsLIAUgBk8NAiACIAVBA3RqIgApAwAhMCAAIAIgDEEDdGoiACkDADcDACAAIDA3AwALIAIgDEEDdGorAwALOQMADwsAC4oWBR18In8BfgJ7AX0CQAJAIAEgAiAAKwMA/AMiICACICBJGyIwTw0AIABBGGorAwAhBiAAQegAaisDAPwDITUgAEHgAGorAwD8AyE2IABB2ABqKwMA/AMhMSAAQdAAaisDAPwDITcgAEHIAGorAwD8AyE4IABBOGorAwD8AyE5IABBMGorAwD8AyE6IABBKGorAwD8AyEsIABByAFqITsgAEFAaysDAPwDIiRBBGohMiAkQQRrIS0gAEEIaisDAPwDIiNBAWshPCAgICNrIT0gI0ECayE+ICAgI0EBdCIuayE/IABBIGorAwAiBCAEoCETA0AgASIhQQFqIQECQAJAICFBAnQiJSA5aiJAKgIAuyIJRDMzMzMzM9M/ZkUNACAGIAlmRQ0AAkAgLEUEQEEAISBBACEnQQAhKEEAISZBACEADAELICUgNWoqAgC7IQwgJSA2aioCALshDSAlIDpqKgIAuyEOQQAhAkEAIShBACEgQQAhJkEAIScCQANAIDsgAkHAAmxqIQAgICEiA0AgIiEgIAIiIkEBaiECAn8CQEQAAAAAAADwPyAAQTBqKwMAIABBMGsrAwAgDqIgAEEQaysDACANoqAgAEEQaisDACAMoqCgoyIEIABBKGorAwAgAEE4aysDACAOoiAAQRhrKwMAIA2ioCAAQQhqKwMAIAyioKCiIgVEMzMzMzMz079mDQAgAEGYAWorAwAiCiAAQYgBaisDACIUIABB6ABqKwMAIhVEAAAAAAAA8D8gAEE4aisDACIWIABByAFqKwMAIgMgBCAAQRhqKwMAIABByABrIjMrAwAgDqIgAEEoaysDACANoqAgAEEIaysDACAMoqCgoqIiEaIgBCAAQSBqKwMAIABBQGorAwAgDqIgAEEgaysDACANoqAgACsDACAMoqCgoiADoiISIABByABqKwMAIheioCAFIAOiIgOjoSAAQdgAaisDACIYoUQAAAAAAADgP6IiBaIgAEH4AGorAwAiGSAAQeAAaisDACIaIBEgAEFAaysDACIboiASIABB0ABqKwMAIhyioCADo0QAAAAAAADwP6CgRAAAAAAAAOA/oiIHoqCgoiIEIApjRQ0AIAREAAAAAAAAAABmRQ0AIABBoAFqKwMAIgggAEGQAWorAwAiHSAFIABB8ABqKwMAIh6iIAcgAEGAAWorAwAiH6KgoKIiBUQAAAAAAAAAAGZFDQAgBSAIY0UNACAEnCAKIAWcoqD8AiIpQQBIDQAgAEGoAWorAwD8AyIvIClBAnRqIioqAgC7IgREMzMzMzMz0z9mRQ0AIAQgBmVFDQACQAJAAkACQCADIASgIgcgEyAERLgehetRuJ4/oqUiBWRFBEAgB5kiCyAFY0UEQCApIAr8AyIrIAj8A0EBa2xPDQMgKSArSQ0DIAcgBZpjRQ0DICtFDQIgKSArcCIiRQ0DICIgK0EBa0YNA0EAISICf0EAICpBBGsqAgC7IgdEMzMzMzMz0z9mRQ0AGkEAIAYgB2ZFDQAaQQAgAyAHoJkgA0R7FK5H4XqUv6JjRQ0AGkEBCyFBAkAgKkEEaioCALsiC0QzMzMzMzPTP2ZFDQAgBiALZkUNACADIAugmSADRHsUrkfhepS/omNFDQBBASEiCyAiIEFqISpBACEiAn9BACAvICkgK2tBAnRqKgIAuyIPRDMzMzMzM9M/ZkUNABpBACAGIA9mRQ0AGkEAIAMgD6CZIANEexSuR+F6lL+iY0UNABpBAQsgKmohKgJAIC8gKSArakECdGoqAgC7IhBEMzMzMzMz0z9mRQ0AIAYgEGZFDQAgAyAQoJkgA0R7FK5H4XqUv6JjRQ0AQQEhIgsgIiAqakEBSw0EIAcgBKGZIAVjRQ0GIAsgBKGZIAVjRQ0GIA8gBKGZIAVjRQ0GIBAgBKGZIAVjRQ0GIASaIABBwAFqKwMAIgehIAMgB6GjIgNEAAAAAAAAAABlDQYgA0QAAAAAAADwP2YNBiAIIAggHSAeIBcgM0GAAmorAwAiByADIBIgB6GioCIHoiAWIDNB+AFqKwMAIgsgAyARIAuhoqAiA6KgIASjRAAAAAAAAPA/oCAYoUQAAAAAAADgP6IiC6IgHyAaRAAAAAAAAPA/IBwgB6IgGyADoqAgBKOhoEQAAAAAAADgP6IiB6KgoKIiA2RFDQMgCiAUIBUgC6IgGSAHoqCgoiIIIApjRQ0DIAhEAAAAAAAAAABmRQ0DIANEAAAAAAAAAABmRQ0DIAicIAogA5yioPwCIgBBAEgNAyAAQQJ0IC9qKgIAuyAEoZkgBWNFDQMgKEEBaiEoDAMLICJFIAsgBER7FK5H4XqUP6JjcSAnciEnICANBEEBISAMAgsgJkEBaiEmDAELAAsgAiAsSQ0FDAYLQQEgIEUNAhoLQQIhIAwECyAgCyEiIABBwAJqIQAgAiAsSQ0ACwsgIiEgC0EAIQAgJiAockUEQEEAIShBACEmDAELQQEhAAJAICBFDQAgISAuSQRAQQAhAAwBCyAhID9PBEBBACEADAELAkAgIwRAICEgI3AiAkECSQRAQQAhAAwDCyACID5JDQFBACEADAILAAsgCUR7FK5H4XqUP6IhBAJAICQgJWoiAkEIayoCALsiA70iQkL///////////8Ag0KAgICAgICACH1C/////////+//AFYgQkIAU3INACACQQhqKgIAuyIFvSJCQv///////////wCDQoCAgICAgIAIfUKAgICAgICA8P8AVCBCQgBZcUUNACAJIAShIAP9FCJDIAX9FCJE/fQB/SEAZEUNACAEIAmgIEMgRP31Af0hAGMNAQsgISAua0ECdCAkaioCALsiA70iQkL///////////8Ag0KAgICAgICACH1C/////////+//AFYgQkIAU3IEQEEAIQAMAQsgISAuakECdCAkaioCALsiBb0iQkL///////////8Ag0KAgICAgICACH1CgICAgICAgPD/AFQgQkIAWXFFBEBBACEADAELQQAhACAJIAShIAP9FCJDIAX9FCJE/fQB/SEAZEUNACAEIAmgIEMgRP31Af0hAGMhAAsgJyAmQQFLcUUNAEEBIScgISA4akEBOgAACyAxRQ0BICEgMWotAABFDQELIAEgMEkNAQwCCwJAAkAgAA0AICBBAk8NASAoQQFLDQAgJkECSSAnckEBcQ0BC0MAAAAAIUUCQCAhICNJDQAgISA9Tw0AICNFDQQgISAjcCIARQ0AIAAgPEYNACAhICNrQQJ0IgAgLWoqAgC7IgREMzMzMzMz0z9mRQ0AIAQgBmVFDQAgACAkaioCALsiA0QzMzMzMzPTP2ZFDQAgAyAGZUUNACAAIDJqKgIAuyIFRDMzMzMzM9M/ZkUNACAFIAZlRQ0AICUgLWoqAgC7IglEMzMzMzMz0z9mRQ0AIAYgCWZFDQAgJCAlaioCALsiCkQzMzMzMzPTP2ZFDQAgBiAKZkUNACABQQJ0ICRqKgIAuyIMRDMzMzMzM9M/ZkUNACAGIAxmRQ0AICEgI2pBAnQiACAtaioCALsiDUQzMzMzMzPTP2ZFDQAgBiANZkUNACAAICRqKgIAuyIORDMzMzMzM9M/ZkUNACAGIA5mRQ0AIAAgMmoqAgC7IghEMzMzMzMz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";var ip=16384,lh=262144,dh=new Map;function np(n){let e=dh.get(n);if(e)return e;let t=atob(hh),i=new Uint8Array(t.length);for(let a=0;a<t.length;a++)i[a]=t.charCodeAt(a);return n&&ap(i),e=new WebAssembly.Module(i),dh.set(n,e),e}function ap(n){let e=t=>{let i=0,a=0,s;do s=n[t++],i+=(s&127)*2**a,a+=7;while(s&128);return[i,t]};for(let t=8;t<n.length;){let i=n[t],[a,s]=e(t+1);if(i===2){let[r,A]=e(s);for(let o=0;o<r;o++){let[c,l]=e(A);A=l+c;let[d,m]=e(A);A=m+d;let u=n[A++];if(u===2){if(n[A]!==1)throw new Error("kernels: unexpected memory limits "+n[A]);n[A]=3;return}if(u===0)A=e(A)[1];else if(u===1){A++;let f=n[A++];A=e(A)[1],f&1&&(A=e(A)[1])}else u===3&&(A+=2)}}t=s+a}throw new Error("kernels: no memory import")}function sp(n,e){return new WebAssembly.Instance(np(e),{env:{memory:n}}).exports}var Zb=0,$b=16384,eE=20480,tE=22528,iE=26624,nE=34816,aE=35328,sE=35352,rE=35376,AE=8192,ZA,Ar=0;function oE(n,e){ZA=n,Ar=e}var rp=()=>typeof SharedArrayBuffer=="function"&&globalThis.crossOriginIsolated!==!1,fh=0,cr=1,la=2,uh=3,or=16,Ap=1,eo=2,op=3,to=4,io=5,cp=6,hp=7,lp=8,no=9,dp=10,fp=11,up=12,$A=32,Kt=class{kernels;memory;shared;threads;top;scratch=new Map;copies=new WeakMap;control=0;generation=0;onGrow;constructor(e=!0){if(this.shared=e&&!!ZA&&Ar>0&&rp(),this.memory=new WebAssembly.Memory({initial:32,maximum:ip,...this.shared?{shared:!0}:{}}),this.kernels=sp(this.memory,this.shared),this.top=this.kernels.__heap_base.value,this.threads=1,this.shared){this.control=this.alloc(or*4+$A*8);for(let t=0;t<Ar;t++){let i=this.alloc(lh);ZA().postMessage({memory:this.memory,control:this.control,stack:i+lh,scratch:this.alloc(gp)})}this.threads=1+Ar}}get buffer(){return this.memory.buffer}alloc(e){let t=this.top+63&-64,i=t+e,a=this.buffer.byteLength;if(i>a){let s=Math.ceil((Math.max(i,a*1.5)-a)/65536);this.memory.grow(s),this.onGrow?.()}return this.top=i,t}copy(e){let t=this.copies.get(e);return t===void 0&&(t=this.alloc(e.byteLength),new Float32Array(this.buffer,t,e.length).set(e),this.copies.set(e,t)),t}space(e,t){let i=this.scratch.get(e);if(i&&i.bytes>=t)return i.ptr;i&&(t=Math.max(t,Math.ceil(i.bytes*1.5)));let a=this.alloc(t);return this.scratch.set(e,{ptr:a,bytes:t}),a}parallel(e,t,i,a=0){if(!this.shared){for(let A=0;A<i;A++)gh(this.kernels,this.buffer,e,t,A,void 0);return}let s=new Int32Array(this.buffer,this.control,or),r=this.generation=this.generation+1&4095;for(Atomics.store(s,cr,r<<20|1048575),new Float64Array(this.buffer,this.control+or*4,$A).set(t),Atomics.store(s,la,0),Atomics.store(s,uh,a),Atomics.store(s,cr,r<<20),Atomics.store(s,fh,r|e<<12),Atomics.notify(s,fh),pp(this.kernels,this.memory,s,this.control,r,e,void 0);;){let A=Atomics.load(s,la);if(A>=i)break;Atomics.wait(s,la,A,50)}}},gp=512*5*3*5*4;function pp(n,e,t,i,a,s,r){let A=Array.from(new Float64Array(e.buffer,i+or*4,$A)),o=A[0];for(;;){let c=Atomics.load(t,cr);if(c>>>20!==a||(c&1048575)>=o)return;Atomics.compareExchange(t,cr,c,c+1)===c&&(gh(n,e.buffer,s,A,c&1048575,r,t),Atomics.add(t,la,1),Atomics.notify(t,la))}}function gh(n,e,t,i,a,s,r){if(t===Ap){let[,A,o,c,l,d,m,u,f,p,g,h,I]=i,E=a*I,b=Math.min(I,g-E);b>0&&n.integrate(A,o,c,l,d,m,u,f,p+20*E,b,h+E)}else if(t===eo){let[,A,o,c,l,d,m,u,f,p,g,h,I]=i;n.votes(A,o,c,l,d,m,u,f,p,g,h,a*I,(a+1)*I)}else if(t===io){let[,A,o,c,l,d,m,u]=i;n.render_depth(A,o,c,l,d,m,a*u,Math.min(d,(a+1)*u))}else if(t===cp){let[,A,o,c]=i;n.vis_scale(A,a,o+c*a)}else if(t===no){let[,A,o,c,l,d,m,u]=i;n.frame_points(A,o,c,l,d,a*u,Math.min(m,(a+1)*u))}else if(t===dp){let[,A,o,c,l,d]=i;n.frame_smooth(A,o,c,l,a*d,Math.min(l,(a+1)*d))}else if(t===fp){let[,A,o,c]=i;n.frame_incidence(A,a*c,Math.min(o,(a+1)*c))}else if(t===up){let[,A,o,c,l]=i;n.align_check(A,a*c,Math.min(o,(a+1)*c),l+64*a)}else if(t===lp){let[,A,o]=i;n.snap_planes(A,a*o,(a+1)*o)}else if(t===hp){let[,A,o,c]=i;new Uint32Array(e,c+64*a,1)[0]=n.visibility(A,a*o,(a+1)*o)}else if(t===to){let[,A,o,c,l,d]=i;n.detail_field(A,o,c,l,d,a,a+1)}else if(t===op){let[,A,o,c,l,d,m,u,f,p,g]=i,h=o+44*a,I=new Int32Array(e,h+32,3),E=s??m,b=s!==void 0?s+512*5*3*3*4:u,C=n.mesh(A,h,I[0],I[1],I[2],c,l,d,E,b),M=new Int32Array(e,f+8*a,2);if(!r){M[0]=-1,M[1]=C;return}let v=C*4+C/3*2*4,w=Atomics.add(r,uh,v);if(w+v>p+g){M[0]=-2,M[1]=C;return}let B=new Uint8Array(e);B.copyWithin(w,E,E+C*4),B.copyWithin(w+C*4,b,b+C/3*2*4),M[0]=w,M[1]=C}}function dE(n,e,t,i,a=1/0){let{width:s,height:r,rawValueToMeters:A,data:o}=t,c=i==="float32"?new Float32Array(o):new Uint16Array(o);if(c.length!==s*r||!(A>0))throw new Error("Unsupported depth format");let l=Math.min(1,Math.sqrt(a/(s*r))),d=Math.floor(s*l),m=Math.floor(r*l),u=new Float32Array(d*m);if(l===1)for(let f=0;f<u.length;f++)u[f]=c[f]*A;else for(let f=0;f<m;f++){let p=Math.floor((f+.5)*r/m)*s;for(let g=0;g<d;g++)u[f*d+g]=c[p+Math.floor((g+.5)*s/d)]*A}return{time:n,width:d,height:m,depth:u,pose:Array.from(e.transform.matrix),projection:Array.from(e.projectionMatrix),uv:Array.from(t.normDepthBufferFromNormView.matrix)}}function mp(n,e=!1){return n&&Number.isFinite(n.time)&&Number.isInteger(n.width)&&Number.isInteger(n.height)&&n.width>=4&&n.height>=4&&n.width*n.height<=1024*1024&&n.depth instanceof Float32Array&&n.depth.length===n.width*n.height&&[n.pose,n.projection,n.uv].every(t=>Array.isArray(t)&&t.length===16&&t.every(Number.isFinite)&&Math.abs(new je().fromArray(t).determinant())>1e-10)&&n.pose.slice(12,15).every(t=>Math.abs(t)<(e?1e6:80))}var Ip,Lt=class{f;toCamera;toWorld;invProjection;toViewUV;origin;constructor(e){this.f=e,this.toWorld=new je().fromArray(e.pose),this.toCamera=this.toWorld.clone().invert(),this.invProjection=new je().fromArray(e.projection).invert(),this.toViewUV=new je().fromArray(e.uv).invert(),this.origin=new F().setFromMatrixPosition(this.toWorld)}cached=[];points(e=this.f.depth){let t=this.cached.find(d=>d.depth===e);if(t)return t.points;let i=Ip??=new Kt(!1),a=e.length,s=i.space("view",400),r=i.space("depth",a*4),A=i.space("points",a*24),o=i.buffer,c=new Float64Array(o,s,50);c.set(this.toViewUV.elements,0),c.set(this.invProjection.elements,16),c.set(this.toWorld.elements,32),c[48]=this.f.width,c[49]=this.f.height,new Float32Array(o,r,a).set(e),i.kernels.points(s,r,A);let l=new Float64Array(i.buffer,A,a*3).slice();return this.cached.unshift({depth:e,points:l}),this.cached.length>3&&this.cached.pop(),l}pointsInto(e,t,i,a,s){let r=this.f.width*this.f.height,A=e.space("points-record",400),o=new Float64Array(e.buffer,A,50);o[0]=this.f.width,o[1]=this.f.height,o.set(this.toViewUV.elements,2),o.set(this.invProjection.elements,18),o.set(this.toWorld.elements,34);let c=Math.ceil(r/e.threads/16)*16,l=Math.ceil(r/c);e.parallel(no,[l,A,t,i,a,s,r,c],l)}point(e,t,i,a=new F){let s=this.toViewUV.elements,r=this.invProjection.elements,A=this.toWorld.elements,o=(e+.5)/this.f.width,c=(t+.5)/this.f.height,l=1/(s[3]*o+s[7]*c+s[11]*0+s[15]),d=2*((s[0]*o+s[4]*c+s[8]*0+s[12])*l)-1,m=1-2*((s[1]*o+s[5]*c+s[9]*0+s[13])*l);l=1/(r[3]*d+r[7]*m+r[11]*0+r[15]);let u=(r[0]*d+r[4]*m+r[8]*0+r[12])*l,f=(r[1]*d+r[5]*m+r[9]*0+r[13])*l,p=(r[2]*d+r[6]*m+r[10]*0+r[14])*l,g=-i/p;return u*=g,f*=g,p*=g,l=1/(A[3]*u+A[7]*f+A[11]*p+A[15]),a.set((A[0]*u+A[4]*f+A[8]*p+A[12])*l,(A[1]*u+A[5]*f+A[9]*p+A[13])*l,(A[2]*u+A[6]*f+A[10]*p+A[14])*l)}pixel(e,t,i){let{projection:a,uv:s,width:r,height:A}=this.f,o=.5*(1+(a[0]*e+a[4]*t)/-i-a[8]),c=.5*(1-(a[1]*e+a[5]*t)/-i+a[9]),l=(o*s[0]+c*s[4]+s[12])*r,d=(o*s[1]+c*s[5]+s[13])*A;return l>=0&&d>=0&&l<r&&d<A?Math.floor(d)*r+Math.floor(l):-1}center(){let e=this.pixel(0,0,-1);return e<0?0:this.f.depth[e]}};function fE(n,e){if(!(e>0&&Number.isFinite(e)))return null;let t=n*100-e;return{cm:t,percent:100*t/e}}function uE(n,e){let t=new Lt(n),i=0,a=0,s=0;for(let r of[.173,.5,.827])for(let A of[.239,.5,.761]){let o=new F(2*r-1,1-2*A,0).applyMatrix4(t.invProjection),c=t.pixel(o.x,o.y,o.z);if(c<0)continue;let l=e.getDepthInMeters(r,A);if(!Number.isFinite(l)||!l)continue;let d=Math.abs(l-n.depth[c]);i++,d>.003&&a++,s=Math.max(s,d)}return{compared:i,mismatches:a,maxDeltaM:s}}function gE(n){let e=new DataView(n),t=new TextDecoder;if(n.byteLength>48*1024**2||t.decode(n.slice(0,4))!=="XRD1")throw Error("Invalid capture");let i=[],a=4;for(;a<n.byteLength;){let s=e.getUint32(a,!0);if(a+=4,s>4096||i.length>=500)throw Error("Invalid header");let r=JSON.parse(t.decode(n.slice(a,a+s)));a+=s;let A=a+4*r.width*r.height,o={...r,depth:new Float32Array(n.slice(a,A))};if(!mp(o))throw Error("Invalid depth frame");i.push(o),a=A}if(!i.length)throw Error("Empty capture");return i}var mE=(function(){var n="b9H79TebbbeJq9Geueu9Geub9Gbb9Gvuuuuueu9Gduueu9Gluuuueu9Gvuuuuub9Gouuuuuub9Gluuuub9GiuuueuiKLdilevlevlooroowwvwbDDbelve9Weiiviebeoweuec:G:Qdkr;RiOo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWVbe8F9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWV9c9V919U9KbdE9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949wWV79P9V9UbiY9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWVbl8E9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWV9c9V919U9Kbv8A9TW79O9V9Wt9FW9U9J9V9KW69U9KW949wWV79P9V9UboE9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JWbra9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JW9c9V919U9KbwL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9p9JtbDK9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9r919HtbqL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWVT949WbkE9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OWbPa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OW9ttV9P9Wbsa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9WbzK9TW79O9V9Wt9F79W9Ht9P9H29t9VVt9sW9T9H9WbHl79IV9RbODwebcekdQXq;A9pLdbk;QqeKu8Jjjjjbcjo9Rgv8Kjjjjbcbhodnalcefae0mbabcbRbN:kjjbc:GeV86bbavcjdfcbcjdzNjjjb8AdnaiTmbavcjdfadalz:tjjjb8Akabaefhrabcefhwavalfcbcbcjdal9RalcFe0EzNjjjb8Aavavcjdfalz:tjjjbhDcj;abal9Uc;WFbGgecjdaecjd6Ehqcbhkindndnaiak9nmbaDcjlfcbcjdzNjjjb8Aaqaiak9Rakaqfai6Egxcsfgecl4cifcd4hmadakal2fhPdndndnaec9WGgsTmbcbhzaPhHawhOxekdnaxmbalheinaraw9Ram6miawcbamzNjjjbamfhwaecufgembxvkkcbhAaPhOinaDaAfRbbhCaDcjlfheaOhoaxhXinaeaoRbbgQaC9RgCcetaCcKtcK91cr4786bbaoalfhoaecefheaQhCaXcufgXmbkaraw9Ram6mdaOcefhOawcbamzNjjjbamfhwaAcefgAal9hmbxlkkindnaxTmbaDazfRbbhCaDcjlfheaHhoaxhXinaeaoRbbgQaC9RgCcetaCcKtcK91cr4786bbaoalfhoaecefheaQhCaXcufgXmbkkaraO9Ram6mearaOcbamzNjjjbgLamfgw9RcK6mecbhKaDcjlfhOinaDcjlfaKfhYcwhAczhQceheindndnaegXce9hmbcuhoaYRbbmecbhodninaogecsSmeaecefhoaOaefcefRbbTmbkkcucbaecs6EhoxekaXcethocuaXtc;:bGcFb7hCcbheinaoaCaOaefRbb9nfhoaecefgecz9hmbkkaoaQaoaQ6geEhQaXaAaeEhAaXcetheaXcl6mbkdndndndnaAcufPdiebkaLaKco4fgeaeRbbcdciaAclSEaKci4coGtV86bbaAcw9hmeawaY8Pbb83bbawcwfaYcwf8Pbb83bbawczfhwxdkaLaKco4fgeaeRbbceaKci4coGtV86bbkdncwaA9Tg8Ambinawcb86bbawcefhwxbkkcuaAtcu7hYcbhEaOh3ina3hea8AhCcbhoinaeRbbgQaYcFeGgXaQaX6EaoaAtVhoaecefheaCcufgCmbkawao86bba3a8Afh3awcefhwaEa8AfgEcz6mbkcbheindnaOaefRbbgoaX6mbawao86bbawcefhwkaecefgecz9hmbkkdnaKczfgKas9pmbaOczfhOaraw9RcL0mekkaKas6meawTmeaHcefhHawhOazcefgzalSmixbkkcbhoxikcbhoaraw9Ralcaalca0E6mddnalc8F0mbawcbcaal9RgezNjjjbaefhwkawaDcjdfalz:tjjjbalfab9RhoxdkaDaPaxcufal2falz:tjjjb8Aaxakfhkawmbkcbhokavcjof8Kjjjjbaok9heeuaecaaeca0Eabcj;abae9Uc;WFbGgdcjdadcjd6Egdfcufad9Uae2adcl4cifcd4adV2fcefkmbcbabBdN:kjjbk:zse5u8Jjjjjbc;ae9Rgl8Kjjjjbcbhvdnaici9UgocHfae0mbabcbyd:e:kjjbgrc;GeV86bbalc;abfcFecjezNjjjb8AalcUfgw9cu83ibalc8WfgD9cu83ibalcyfgq9cu83ibalcafgk9cu83ibalcKfgx9cu83ibalczfgm9cu83ibal9cu83iwal9cu83ibabaefc9WfhPabcefgsaofhednaiTmbcmcsarcb9kgzEhHcbhOcbhAcbhCcbhXcbhQindnaeaP9nmbcbhvxikaQcufhvadaCcdtfgLydbhKaLcwfydbhYaLclfydbh8AcbhEdndndninalc;abfavcsGcitfgoydlh3dndndnaoydbgoaK9hmba3a8ASmekdnaoa8A9hmba3aY9hmbaEcefhExekaoaY9hmea3aK9hmeaEcdfhEkaEc870mdaXcufhvaLaEciGcx2goc:y1jjbfydbcdtfydbh3aLaocN1jjbfydbcdtfydbh8AaLaoc:q1jjbfydbcdtfydbhKcbhodnindnalavcsGcdtfydba39hmbaohYxdkcuhYavcufhvaocefgocz9hmbkkaOa3aOSgvaYce9iaYaH9oVgoGfhOdndndncbcsavEaYaoEgvcs9hmbarce9imba3a3aAa3cefaASgvEgAcefSmecmcsavEhvkasavaEcdtc;WeGV86bbavcs9hmea3aA9Rgvcetavc8F917hvinaeavcFb0crtavcFbGV86bbaecefheavcje6hoavcr4hvaoTmbka3hAxvkcPhvasaEcdtcPV86bba3hAkavTmiavaH9omicdhocehEaQhYxlkavcufhvaEclfgEc;ab9hmbkkdnaLceaYaOSceta8AaOSEcx2gvc:q1jjbfydbcdtfydbgKTaLavcN1jjbfydbcdtfydbg8AceSGaLavc:y1jjbfydbcdtfydbg3cdSGaOcb9hGazGg5ce9hmbaw9cu83ibaD9cu83ibaq9cu83ibak9cu83ibax9cu83ibam9cu83ibal9cu83iwal9cu83ibcbhOkcbhEaXcufgvhodnindnalaocsGcdtfydba8A9hmbaEhYxdkcuhYaocufhoaEcefgEcz9hmbkkcbhodnindnalavcsGcdtfydba39hmbaohExdkcuhEavcufhvaocefgocz9hmbkkaOaKaOSg8EfhLdndnaYcm0mbaYcefhYxekcbcsa8AaLSgvEhYaLavfhLkdndnaEcm0mbaEcefhExekcbcsa3aLSgvEhEaLavfhLkc9:cua8EEh8FcbhvaEaYcltVgacFeGhodndndninavcj1jjbfRbbaoSmeavcefgvcz9hmbxdkka5aKaO9havcm0VVmbasavc;WeV86bbxekasa8F86bbaeaa86bbaecefhekdna8EmbaKaA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombkaKhAkdnaYcs9hmba8AaA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombka8AhAkdnaEcs9hmba3aA9Rgvcetavc8F917hvinaeavcFb0gocrtavcFbGV86bbavcr4hvaecefheaombka3hAkalaXcdtfaKBdbaXcefcsGhvdndnaYPzbeeeeeeeeeeeeeebekalavcdtfa8ABdbaXcdfcsGhvkdndnaEPzbeeeeeeeeeeeeeebekalavcdtfa3BdbavcefcsGhvkcihoalc;abfaQcitfgEaKBdlaEa8ABdbaQcefcsGhYcdhEavhXaLhOxekcdhoalaXcdtfa3BdbcehEaXcefcsGhXaQhYkalc;abfaYcitfgva8ABdlava3Bdbalc;abfaQaEfcsGcitfgva3BdlavaKBdbascefhsaQaofcsGhQaCcifgCai6mbkkcbhvaeaP0mbcbhvinaeavfavcj1jjbfRbb86bbavcefgvcz9hmbkaeab9Ravfhvkalc;aef8KjjjjbavkZeeucbhddninadcefgdc8F0meceadtae6mbkkadcrfcFeGcr9Uci2cdfabci9U2cHfkmbcbabBd:e:kjjbk:ydewu8Jjjjjbcz9Rhlcbhvdnaicvfae0mbcbhvabcbRb:e:kjjbc;qeV86bbal9cb83iwabcefhoabaefc98fhrdnaiTmbcbhwcbhDindnaoar6mbcbskadaDcdtfydbgqalcwfawaqav9Rgvavc8F91gv7av9Rc507gwcdtfgkydb9Rgvc8E91c9:Gavcdt7awVhvinaoavcFb0gecrtavcFbGV86bbavcr4hvaocefhoaembkakaqBdbaqhvaDcefgDai9hmbkkcbhvaoar0mbaocbBbbaoab9RclfhvkavkBeeucbhddninadcefgdc8F0meceadtae6mbkkadcwfcFeGcr9Uab2cvfk:bvli99dui99ludnaeTmbcuadcetcuftcu7:Yhvdndncuaicuftcu7:YgoJbbbZMgr:lJbbb9p9DTmbar:Ohwxekcjjjj94hwkcbhicbhDinalclfIdbgrJbbbbJbbjZalIdbgq:lar:lMalcwfIdbgk:lMgr:varJbbbb9BEgrNhxaqarNhrdndnakJbbbb9GTmbaxhqxekJbbjZar:l:tgqaq:maxJbbbb9GEhqJbbjZax:l:tgxax:marJbbbb9GEhrkdndnalcxfIdbgxJbbj:;axJbbj:;9GEgkJbbjZakJbbjZ9FEavNJbbbZJbbb:;axJbbbb9GEMgx:lJbbb9p9DTmbax:Ohmxekcjjjj94hmkdndnaqJbbj:;aqJbbj:;9GEgxJbbjZaxJbbjZ9FEaoNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:OhPxekcjjjj94hPkdndnarJbbj:;arJbbj:;9GEgqJbbjZaqJbbjZ9FEaoNJbbbZJbbb:;arJbbbb9GEMgr:lJbbb9p9DTmbar:Ohsxekcjjjj94hskdndnadcl9hmbabaifgzas86bbazcifam86bbazcdfaw86bbazcefaP86bbxekabaDfgzas87ebazcofam87ebazclfaw87ebazcdfaP87ebkalczfhlaiclfhiaDcwfhDaecufgembkkk;hlld99eud99eudnaeTmbdndncuaicuftcu7:YgvJbbbZMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikaic;8FiGhrinabcofcicdalclfIdb:lalIdb:l9EgialcwfIdb:lalaicdtfIdb:l9EEgialcxfIdb:lalaicdtfIdb:l9EEgiarV87ebdndnJbbj:;JbbjZalaicdtfIdbJbbbb9DEgoalaicd7cdtfIdbJ;Zl:1ZNNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabcdfaq87ebdndnalaicefciGcdtfIdbJ;Zl:1ZNaoNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabaq87ebdndnaoalaicufciGcdtfIdbJ;Zl:1ZNNgoJbbj:;aoJbbj:;9GEgwJbbjZawJbbjZ9FEavNJbbbZJbbb:;aoJbbbb9GEMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikabclfai87ebabcwfhbalczfhlaecufgembkkk;3viDue99eu8Jjjjjbcjd9Rgo8Kjjjjbadcd4hrdndndndnavcd9hmbadcl6meaohwarhDinawc:CuBdbawclfhwaDcufgDmbkaeTmiadcl6mdarcdthqalhkcbhxinaohwakhDarhminawawydbgPcbaDIdbgs:8cL4cFeGc:cufasJbbbb9BEgzaPaz9kEBdbaDclfhDawclfhwamcufgmmbkakaqfhkaxcefgxaeSmixbkkaeTmdxekaeTmekarcdthkavce9hhqadcl6hdcbhxindndndnaqmbadmdc:CuhDalhwarhminaDcbawIdbgs:8cL4cFeGc:cufasJbbbb9BEgPaDaP9kEhDawclfhwamcufgmmbxdkkc:CuhDdndnavPleddbdkadmdaohwalhmarhPinawcbamIdbgs:8cL4cFeGgzc;:bazc;:b9kEc:cufasJbbbb9BEBdbamclfhmawclfhwaPcufgPmbxdkkadmecbhwarhminaoawfcbalawfIdbgs:8cL4cFeGgPc8AaPc8A9kEc:cufasJbbbb9BEBdbawclfhwamcufgmmbkkadmbcbhwarhPinaDhmdnavceSmbaoawfydbhmkdndnalawfIdbgscjjj;8iamai9RcefgmcLt9R::NJbbbZJbbb:;asJbbbb9GEMgs:lJbbb9p9DTmbas:Ohzxekcjjjj94hzkabawfazcFFFrGamcKtVBdbawclfhwaPcufgPmbkkabakfhbalakfhlaxcefgxae9hmbkkaocjdf8Kjjjjbk;HqdCui998Jjjjjbc:qd9Rgv8Kjjjjbavc:Sefcbc;KbzNjjjb8AcbhodnadTmbcbhoaiTmbdnabae9hmbavcuadcdtgradcFFFFi0Ecbyd:m:kjjbHjjjjbbgeBd:SeavceBd:mdaeabarz:tjjjb8Akavc:GefcwfcbBdbav9cb83i:Geavc:Gefaeadaiavc:Sefz:njjjbavyd:Gehwadci9UgDcbyd:m:kjjbHjjjjbbhravc:Sefavyd:mdgqcdtfarBdbavaqcefgkBd:mdarcbaDzNjjjbhxavc:SefakcdtfcuaicdtaicFFFFi0Ecbyd:m:kjjbHjjjjbbgmBdbavaqcdfgPBd:mdawhramhkinakalIdbalarydbgscwascw6Ecdtfc;ebfIdbMUdbarclfhrakclfhkaicufgimbkavc:SefaPcdtfcuaDcdtadcFFFF970Ecbyd:m:kjjbHjjjjbbgPBdbdnadci6mbaehraPhkaDhiinakamarydbcdtfIdbamarclfydbcdtfIdbMamarcwfydbcdtfIdbMUdbarcxfhrakclfhkaicufgimbkkaqcifhoavc;qbfhzavhravyd:KehHavyd:OehOcbhscbhkcbhAcehCinarhXcihQaeakci2gLcdtfgrydbhdarclfydbhqabaAcx2fgicwfarcwfydbgKBdbaiclfaqBdbaiadBdbaxakfce86bbazaKBdwazaqBdlazadBdbaPakcdtfcbBdbdnasTmbcihQaXhiinazaQcdtfaiydbgrBdbaQaraK9harad9haraq9hGGfhQaiclfhiascufgsmbkkaAcefhAcbhsinaOaHaeasaLfcdtfydbcdtgifydbcdtfgKhrawaifgqydbgdhidnadTmbdninarydbakSmearclfhraicufgiTmdxbkkaraKadcdtfc98fydbBdbaqaqydbcufBdbkascefgsci9hmbkdndnaQTmbcuhkJbbbbhYcbhqavyd:KehKavyd:OehLindndnawazaqcdtfydbcdtgsfydbgrmbaqcefhqxekaqcs0hiamasfgdIdbh8AadalcbaqcefgqaiEcdtfIdbalarcwarcw6Ecdtfc;ebfIdbMgEUdbaEa8A:thEarcdthiaLaKasfydbcdtfhrinaParydbgscdtfgdaEadIdbMg8AUdba8AaYaYa8A9DgdEhYasakadEhkarclfhraic98fgimbkkaqaQ9hmbkakcu9hmekaCaD9pmdindnaxaCfRbbmbaChkxdkaDaCcefgC9hmbxikkaQczaQcz6EhsazhraXhzakcu9hmbkkaocdtavc:Seffc98fhrdninaoTmearydbcbyd1:kjjbH:bjjjbbarc98fhraocufhoxbkkavc:qdf8Kjjjjbk;IlevucuaicdtgvaicFFFFi0Egocbyd:m:kjjbHjjjjbbhralalyd9GgwcdtfarBdbalawcefBd9GabarBdbaocbyd:m:kjjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdlcuadcdtadcFFFFi0Ecbyd:m:kjjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdwabydbcbavzNjjjb8Aadci9UhDdnadTmbabydbhoaehladhrinaoalydbcdtfgvavydbcefBdbalclfhlarcufgrmbkkdnaiTmbabydbhlabydlhrcbhvaihoinaravBdbarclfhralydbavfhvalclfhlaocufgombkkdnadci6mbabydlhrabydwhvcbhlinaecwfydbhoaeclfydbhdaraeydbcdtfgwawydbgwcefBdbavawcdtfalBdbaradcdtfgdadydbgdcefBdbavadcdtfalBdbaraocdtfgoaoydbgocefBdbavaocdtfalBdbaecxfheaDalcefgl9hmbkkdnaiTmbabydlheabydbhlinaeaeydbalydb9RBdbalclfhlaeclfheaicufgimbkkkQbabaeadaic:01jjbz:mjjjbkQbabaeadaic:C:jjjbz:mjjjbk9DeeuabcFeaicdtzNjjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk;Wkivuo99lu8Jjjjjbc;W;Gb9Rgl8Kjjjjbcbhvalcj;Gbfcbc;KbzNjjjb8AalcuadcdtadcFFFFi0Egocbyd:m:kjjbHjjjjbbgrBdj9GalceBd;G9GalcFFF;7rBdwal9cFFF;7;3FF:;Fb83dbalcFFF97Bd;S9Gal9cFFF;7FFF:;u83d;K9Gaicd4hwdndnadmbJFFuFhDJFFuuhqJFFuuhkJFFuFhxJFFuuhmJFFuFhPxekawcdthsaehzincbhiinalaifgHazaifIdbgDaHIdbgxaxaD9EEUdbalc;K;GbfaifgHaDaHIdbgxaxaD9DEUdbaiclfgicx9hmbkazasfhzavcefgvad9hmbkalIdwhqalId;S9GhDalIdlhkalId;O9GhxalIdbhmalId;K9GhPkdndnadTmbJbbbbJbbjZJbbbbaPam:tgPaPJbbbb9DEgPaxak:tgxaxaP9DEgxaDaq:tgDaDax9DEgD:vaDJbbbb9BEhDawcdthsarhHadhzindndnaDaeIdbam:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcv2c;j:KM;jbGhvdndnaDaeclfIdbak:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcq2cM;j:KMeGavVhvdndnaDaecwfIdbaq:tNJb;au9eNJbbbZMgx:lJbbb9p9DTmbax:Ohixekcjjjj94hikaHavaicztaicwtcj;GiGVaicsGVc:p;G:dKGcH2c;d;H:WKGcC2c:KM;j:KdGVBdbaeasfheaHclfhHazcufgzmbkalcbcj;GbzNjjjbhiarhHadheinaiaHydbgzcFrGcx2fgvavydbcefBdbaiazcq4cFrGcx2fgvavydlcefBdlaiazcC4cFrGcx2fgzazydwcefBdwaHclfhHaecufgembxdkkalcbcj;GbzNjjjb8AkcbhHcbhzcbhecbhvinalaHfgiydbhsaiazBdbaicwfgwydbhOawavBdbaiclfgiydbhwaiaeBdbasazfhzaOavfhvawaefheaHcxfgHcj;Gb9hmbkcbhHalaocbyd:m:kjjbHjjjjbbgiBd:e9GdnadTmbabhzinazaHBdbazclfhzadaHcefgH9hmbkabhHadhzinalaraHydbgecdtfydbcFrGcx2fgvavydbgvcefBdbaiavcdtfaeBdbaHclfhHazcufgzmbkaihHadhzinalaraHydbgecdtfydbcq4cFrGcx2fgvavydlgvcefBdlabavcdtfaeBdbaHclfhHazcufgzmbkabhHadhzinalaraHydbgecdtfydbcC4cFrGcx2fgvavydwgvcefBdwaiavcdtfaeBdbaHclfhHazcufgzmbkcbhHinabaiydbcdtfaHBdbaiclfhiadaHcefgH9hmbkkclhidninaic98Smealcj;Gbfaifydbcbyd1:kjjbH:bjjjbbaic98fhixbkkalc;W;Gbf8Kjjjjbk9teiucbcbyd:q:kjjbgeabcifc98GfgbBd:q:kjjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd:q:kjjbgeabcrfc94GfgbBd:q:kjjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd:q:kjjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd:q:kjjbfgdBd:q:kjjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akkk:Iddbcjwk:edb4:h9w9N94:P:gW:j9O:ye9Pbbbbbbebbbdbbbebbbdbbbbbbbdbbbbbbbebbbbbbb:l29hZ;69:9kZ;N;76Z;rg97Z;z;o9xZ8J;B85Z;:;u9yZ;b;k9HZ:2;Z9DZ9e:l9mZ59A8KZ:r;T3Z:A:zYZ79OHZ;j4::8::Y:D9V8:bbbb9s:49:Z8R:hBZ9M9M;M8:L;z;o8:;8:PG89q;x:J878R:hQ8::M:B;e87bbbbbbjZbbjZbbjZ:E;V;N8::Y:DsZ9i;H;68:xd;R8:;h0838:;W:NoZbbbb:WV9O8:uf888:9i;H;68:9c9G;L89;n;m9m89;D8Ko8:bbbbf:8tZ9m836ZS:2AZL;zPZZ818EZ9e:lxZ;U98F8:819E;68:bc:eqkzebbbebbbdbbba:vbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(u){t=u.instance,t.exports.__wasm_call_ctors(),t.exports.meshopt_encodeVertexVersion(0),t.exports.meshopt_encodeIndexVersion(1)});function a(u){for(var f=new Uint8Array(u.length),p=0;p<u.length;++p){var g=u.charCodeAt(p);f[p]=g>96?g-97:g>64?g-39:g+4}for(var h=0,p=0;p<u.length;++p)f[h++]=f[p]<60?e[f[p]]:(f[p]-60)*64+f[++p];return f.buffer.slice(0,h)}function s(u){if(!u)throw new Error("Assertion failed")}function r(u){return new Uint8Array(u.buffer,u.byteOffset,u.byteLength)}function A(u,f,p,g){var h=t.exports.sbrk,I=h(f.length*4),E=h(p*4),b=new Uint8Array(t.exports.memory.buffer),C=r(f);b.set(C,I),g&&g(I,I,f.length,p);var M=u(E,I,f.length,p);b=new Uint8Array(t.exports.memory.buffer);var v=new Uint32Array(p);new Uint8Array(v.buffer).set(b.subarray(E,E+p*4)),C.set(b.subarray(I,I+f.length*4)),h(I-h(0));for(var w=0;w<f.length;++w)f[w]=v[f[w]];return[v,M]}function o(u,f,p,g){var h=t.exports.sbrk,I=h(p*4),E=h(p*g),b=new Uint8Array(t.exports.memory.buffer);b.set(r(f),E),u(I,E,p,g),b=new Uint8Array(t.exports.memory.buffer);var C=new Uint32Array(p);return new Uint8Array(C.buffer).set(b.subarray(I,I+p*4)),h(I-h(0)),C}function c(u,f,p,g,h){var I=t.exports.sbrk,E=I(f),b=I(g*h),C=new Uint8Array(t.exports.memory.buffer);C.set(r(p),b);var M=u(E,f,b,g,h),v=new Uint8Array(M);return v.set(C.subarray(E,E+M)),I(E-I(0)),v}function l(u){for(var f=0,p=0;p<u.length;++p){var g=u[p];f=f<g?g:f}return f}function d(u,f){if(s(f==2||f==4),f==4)return new Uint32Array(u.buffer,u.byteOffset,u.byteLength/4);var p=new Uint16Array(u.buffer,u.byteOffset,u.byteLength/2);return new Uint32Array(p)}function m(u,f,p,g,h,I,E){var b=t.exports.sbrk,C=b(p*g),M=b(p*I),v=new Uint8Array(t.exports.memory.buffer);v.set(r(f),M),u(C,p,g,h,M,E);var w=new Uint8Array(p*g);return w.set(v.subarray(C,C+p*g)),b(C-b(0)),w}return{ready:i,supported:!0,reorderMesh:function(u,f,p){var g=f?p?t.exports.meshopt_optimizeVertexCacheStrip:t.exports.meshopt_optimizeVertexCache:void 0;return A(t.exports.meshopt_optimizeVertexFetchRemap,u,l(u)+1,g)},reorderPoints:function(u,f){return s(u instanceof Float32Array),s(u.length%f==0),s(f>=3),o(t.exports.meshopt_spatialSortRemap,u,u.length/f,f*4)},encodeVertexBuffer:function(u,f,p){s(p>0&&p<=256),s(p%4==0);var g=t.exports.meshopt_encodeVertexBufferBound(f,p);return c(t.exports.meshopt_encodeVertexBuffer,g,u,f,p)},encodeIndexBuffer:function(u,f,p){s(p==2||p==4),s(f%3==0);var g=d(u,p),h=t.exports.meshopt_encodeIndexBufferBound(f,l(g)+1);return c(t.exports.meshopt_encodeIndexBuffer,h,g,f,4)},encodeIndexSequence:function(u,f,p){s(p==2||p==4);var g=d(u,p),h=t.exports.meshopt_encodeIndexSequenceBound(f,l(g)+1);return c(t.exports.meshopt_encodeIndexSequence,h,g,f,4)},encodeGltfBuffer:function(u,f,p,g){var h={ATTRIBUTES:this.encodeVertexBuffer,TRIANGLES:this.encodeIndexBuffer,INDICES:this.encodeIndexSequence};return s(h[g]),h[g](u,f,p)},encodeFilterOct:function(u,f,p,g){return s(p==4||p==8),s(g>=1&&g<=16),m(t.exports.meshopt_encodeFilterOct,u,f,p,g,16)},encodeFilterQuat:function(u,f,p,g){return s(p==8),s(g>=4&&g<=16),m(t.exports.meshopt_encodeFilterQuat,u,f,p,g,16)},encodeFilterExp:function(u,f,p,g,h){s(p>0&&p%4==0),s(g>=1&&g<=24);var I={Separate:0,SharedVector:1,SharedComponent:2,Clamped:3};return m(t.exports.meshopt_encodeFilterExp,u,f,p,g,p,h?I[h]:1)}}})();var bE=(function(){var n="b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuikqbeeedddillviebeoweuec:q:Odkr;leDo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949Wbol79IV9Rbrq;w8Wqdbk;esezu8Jjjjjbcj;eb9Rgv8Kjjjjbc9:hodnadcefal0mbcuhoaiRbbc:Ge9hmbavaialfgrad9Radz1jjjbhwcj;abad9Uc;WFbGgocjdaocjd6EhDaicefhocbhqdnindndndnaeaq9nmbaDaeaq9RaqaDfae6Egkcsfglcl4cifcd4hxalc9WGgmTmecbhPawcjdfhsaohzinaraz9Rax6mvarazaxfgo9RcK6mvczhlcbhHinalgic9WfgOawcj;cbffhldndndndndnazaOco4fRbbaHcoG4ciGPlbedibkal9cb83ibalcwf9cb83ibxikalaoRblaoRbbgOco4gAaAciSgAE86bbawcj;cbfaifglcGfaoclfaAfgARbbaOcl4ciGgCaCciSgCE86bbalcVfaAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc7faAaCfgARbbaOciGgOaOciSgOE86bbalctfaAaOfgARbbaoRbegOco4gCaCciSgCE86bbalc91faAaCfgARbbaOcl4ciGgCaCciSgCE86bbalc4faAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc93faAaCfgARbbaOciGgOaOciSgOE86bbalc94faAaOfgARbbaoRbdgOco4gCaCciSgCE86bbalc95faAaCfgARbbaOcl4ciGgCaCciSgCE86bbalc96faAaCfgARbbaOcd4ciGgCaCciSgCE86bbalc97faAaCfgARbbaOciGgOaOciSgOE86bbalc98faAaOfgORbbaoRbigoco4gAaAciSgAE86bbalc99faOaAfgORbbaocl4ciGgAaAciSgAE86bbalc9:faOaAfgORbbaocd4ciGgAaAciSgAE86bbalcufaOaAfglRbbaociGgoaociSgoE86bbalaofhoxdkalaoRbwaoRbbgOcl4gAaAcsSgAE86bbawcj;cbfaifglcGfaocwfaAfgARbbaOcsGgOaOcsSgOE86bbalcVfaAaOfgORbbaoRbegAcl4gCaCcsSgCE86bbalc7faOaCfgORbbaAcsGgAaAcsSgAE86bbalctfaOaAfgORbbaoRbdgAcl4gCaCcsSgCE86bbalc91faOaCfgORbbaAcsGgAaAcsSgAE86bbalc4faOaAfgORbbaoRbigAcl4gCaCcsSgCE86bbalc93faOaCfgORbbaAcsGgAaAcsSgAE86bbalc94faOaAfgORbbaoRblgAcl4gCaCcsSgCE86bbalc95faOaCfgORbbaAcsGgAaAcsSgAE86bbalc96faOaAfgORbbaoRbvgAcl4gCaCcsSgCE86bbalc97faOaCfgORbbaAcsGgAaAcsSgAE86bbalc98faOaAfgORbbaoRbogAcl4gCaCcsSgCE86bbalc99faOaCfgORbbaAcsGgAaAcsSgAE86bbalc9:faOaAfgORbbaoRbrgocl4gAaAcsSgAE86bbalcufaOaAfglRbbaocsGgoaocsSgoE86bbalaofhoxekalao8Pbb83bbalcwfaocwf8Pbb83bbaoczfhokdnaiam9pmbaHcdfhHaiczfhlarao9RcL0mekkaiam6mvaoTmvdnakTmbawaPfRbbhHawcj;cbfhlashiakhOinaialRbbgzce4cbazceG9R7aHfgH86bbaiadfhialcefhlaOcufgOmbkkascefhsaohzaPcefgPad9hmbxikkcbc99arao9Radcaadca0ESEhoxlkaoaxad2fhCdnakmbadhlinaoTmlarao9Rax6mlaoaxfhoalcufglmbkaChoxekcbhmawcjdfhAinarao9Rax6miawamfRbbhHawcj;cbfhlaAhiakhOinaialRbbgzce4cbazceG9R7aHfgH86bbaiadfhialcefhlaOcufgOmbkaAcefhAaoaxfhoamcefgmad9hmbkaChokabaqad2fawcjdfakad2z1jjjb8Aawawcjdfakcufad2fadz1jjjb8Aakaqfhqaombkc9:hoxekc9:hokavcj;ebf8Kjjjjbaok;cseHu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnaeci9UgrcHfal0mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecjez:jjjjb8AavcUf9cu83ibavc8Wf9cu83ibavcyf9cu83ibavcaf9cu83ibavcKf9cu83ibavczf9cu83ibav9cu83iwav9cu83ibaialfc9WfhDaicefgqarfhidnaeTmbcmcsawceSEhkcbhxcbhmcbhPcbhwcbhlindnaiaD9nmbc9:hoxikdndnaqRbbgoc;Ve0mbavc;abfalaocu7gscl4fcsGcitfgzydlhrazydbhzdnaocsGgHak9pmbavawasfcsGcdtfydbaxaHEhoaHThsdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkaxasfhxcdhHavawcdtfaoBdbawasfhwcehsalhOxdkdndnaHcsSmbaHc987aHamffcefhoxekaicefhoai8SbbgHcFeGhsdndnaHcu9mmbaohixekaicvfhiascFbGhscrhHdninao8SbbgOcFbGaHtasVhsaOcu9kmeaocefhoaHcrfgHc8J9hmbxdkkaocefhikasce4cbasceG9R7amfhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhHavawcdtfaoBdbcehsawcefhwalhOaohmxekdnaocpe0mbaxcefgHavawaDaocsGfRbbgocl49RcsGcdtfydbaocz6gzEhravawao9RcsGcdtfydbaHazfgAaocsGgHEhoaHThCdndnadcd9hmbabaPcetfgHax87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHaxBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfaxBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgOaxBdlaOarBdbavawazfgwcsGcdtfaoBdbalcefcsGhOawaCfhwaxhzaAaCfhxxekaxcbaiRbbgOEgzaoc;:eSgHfhraOcsGhCaOcl4hAdndnaOcs0mbarcefhoxekarhoavawaA9RcsGcdtfydbhrkdndnaCmbaocefhxxekaohxavawaO9RcsGcdtfydbhokdndnaHTmbaicefhHxekaicdfhHai8SbegscFeGhzdnascu9kmbaicofhXazcFbGhzcrhidninaH8SbbgscFbGaitazVhzascu9kmeaHcefhHaicrfgic8J9hmbkaXhHxekaHcefhHkazce4cbazceG9R7amfgmhzkdndnaAcsSmbaHhsxekaHcefhsaH8SbbgicFeGhrdnaicu9kmbaHcvfhXarcFbGhrcrhidninas8SbbgHcFbGaitarVhraHcu9kmeascefhsaicrfgic8J9hmbkaXhsxekascefhskarce4cbarceG9R7amfgmhrkdndnaCcsSmbashixekascefhias8SbbgocFeGhHdnaocu9kmbascvfhXaHcFbGhHcrhodninai8SbbgscFbGaotaHVhHascu9kmeaicefhiaocrfgoc8J9hmbkaXhixekaicefhikaHce4cbaHceG9R7amfgmhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfazBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgXazBdlaXarBdbavawaOcz6aAcsSVfgwcsGcdtfaoBdbawaCTaCcsSVfhwalcefcsGhOkaqcefhqavc;abfaOcitfgOarBdlaOaoBdbavc;abfalasfcsGcitfgraoBdlarazBdbawcsGhwalaHfcsGhlaPcifgPae6mbkkcbc99aiaDSEhokavc;aef8Kjjjjbaok:flevu8Jjjjjbcz9Rhvc9:hodnaecvfal0mbcuhoaiRbbc;:eGc;qe9hmbav9cb83iwaicefhraialfc98fhwdnaeTmbdnadcdSmbcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcdtfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfglBdbaoalBdbaDcefgDae9hmbxdkkcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcetfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfgl87ebaoalBdbaDcefgDae9hmbkkcbc99arawSEhokaok:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk;oiliui99iue99dnaeTmbcbhiabhlindndnJ;Zl81Zalcof8UebgvciV:Y:vgoal8Ueb:YNgrJb;:FSNJbbbZJbbb:;arJbbbb9GEMgw:lJbbb9p9DTmbaw:OhDxekcjjjj94hDkalclf8Uebhqalcdf8UebhkabaiavcefciGfcetfaD87ebdndnaoak:YNgwJb;:FSNJbbbZJbbb:;awJbbbb9GEMgx:lJbbb9p9DTmbax:OhDxekcjjjj94hDkabaiavciGfgkcd7cetfaD87ebdndnaoaq:YNgoJb;:FSNJbbbZJbbb:;aoJbbbb9GEMgx:lJbbb9p9DTmbax:OhDxekcjjjj94hDkabaiavcufciGfcetfaD87ebdndnJbbjZararN:tawawN:taoaoN:tgrJbbbbarJbbbb9GE:rJb;:FSNJbbbZMgr:lJbbb9p9DTmbar:Ohvxekcjjjj94hvkabakcetfav87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk9teiucbcbydj1jjbgeabcifc98GfgbBdj1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkkkebcjwklzNbb",e="b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuikqbbebeedddilve9Weeeviebeoweuec:q:6dkr;leDo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949Wbwl79IV9RbDq:p9sqlbzik9:evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaec:q:yjjbfai86bbaecitc:q1jjbfab8Piw83ibaecefgecjd9hmbkk:N8JlHud97euo978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnadcefal0mbcuhoaiRbbc:Ge9hmbavaialfgrad9Rad;8qbbcj;abad9UhlaicefhodnaeTmbadTmbalc;WFbGglcjdalcjd6EhwcbhDinawaeaD9RaDawfae6Egqcsfglc9WGgkci2hxakcethmalcl4cifcd4hPabaDad2fhsakc;ab6hzcbhHincbhOaohAdndninaraA9RaP6meavcj;cbfaOak2fhCaAaPfhocbhidnazmbarao9Rc;Gb6mbcbhlinaCalfhidndndndndnaAalco4fRbbgXciGPlbedibkaipxbbbbbbbbbbbbbbbbpklbxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklbaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklbaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklbaoczfhokdndndndndnaXcd4ciGPlbedibkaipxbbbbbbbbbbbbbbbbpklzxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklzaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklzaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklzaoczfhokdndndndndnaXcl4ciGPlbedibkaipxbbbbbbbbbbbbbbbbpklaxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklaaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spklaaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaiaopbbbpklaaoczfhokdndndndndnaXco4Plbedibkaipxbbbbbbbbbbbbbbbbpkl8WxikaiaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibaXc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkl8WaoclfaYpQbfaXc:q:yjjbfRbbfhoxdkaiaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibaXc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgXcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkl8WaocwfaYpQbfaXc:q:yjjbfRbbfhoxekaiaopbbbpkl8Waoczfhokalc;abfhialcjefak0meaihlarao9Rc;Fb0mbkkdnaiak9pmbaici4hlinarao9RcK6miaCaifhXdndndndndnaAaico4fRbbalcoG4ciGPlbedibkaXpxbbbbbbbbbbbbbbbbpkbbxikaXaopbblaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLgQcdp:meaQpmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9ogLpxiiiiiiiiiiiiiiiip8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkbbaoclfaYpQbfaKc:q:yjjbfRbbfhoxdkaXaopbbwaopbbbgQclp:meaQpmbzeHdOiAlCvXoQrLpxssssssssssssssssp9ogLpxssssssssssssssssp8JgQp5b9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibaKc:q:yjjbfpbbbgYaYpmbbbbbbbbbbbbbbbbaQp5e9cjF;8;4;W;G;ab9:9cU1:NgKcitc:q1jjbfpbibp9UpmbedilvorzHOACXQLpPaLaQp9spkbbaocwfaYpQbfaKc:q:yjjbfRbbfhoxekaXaopbbbpkbbaoczfhokalcdfhlaiczfgiak6mbkkaoTmeaohAaOcefgOclSmdxbkkc9:hoxlkdnakTmbavcjdfaHfhiavaHfpbdbhYcbhXinaiavcj;cbfaXfglpblbgLcep9TaLpxeeeeeeeeeeeeeeeegQp9op9Hp9rgLalakfpblbg8Acep9Ta8AaQp9op9Hp9rg8ApmbzeHdOiAlCvXoQrLgEalamfpblbg3cep9Ta3aQp9op9Hp9rg3alaxfpblbg5cep9Ta5aQp9op9Hp9rg5pmbzeHdOiAlCvXoQrLg8EpmbezHdiOAlvCXorQLgQaQpmbedibedibedibediaYp9UgYp9AdbbaiadfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaEa8EpmwDKYqk8AExm35Ps8E8FgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaLa8ApmwKDYq8AkEx3m5P8Es8FgLa3a5pmwKDYq8AkEx3m5P8Es8Fg8ApmbezHdiOAlvCXorQLgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfglaYaLa8ApmwDKYqk8AExm35Ps8E8FgQaQpmbedibedibedibedip9UgYp9AdbbaladfglaYaQaQpmlvorlvorlvorlvorp9UgYp9AdbbaladfglaYaQaQpmwDqkwDqkwDqkwDqkp9UgYp9AdbbaladfglaYaQaQpmxmPsxmPsxmPsxmPsp9UgYp9AdbbaladfhiaXczfgXak6mbkkaHclfgHad6mbkasavcjdfaqad2;8qbbavavcjdfaqcufad2fad;8qbbaqaDfgDae6mbkkcbc99arao9Radcaadca0ESEhokavcj;kbf8Kjjjjbaokwbz:bjjjbk::seHu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnaeci9UgrcHfal0mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecje;8kbavcUf9cu83ibavc8Wf9cu83ibavcyf9cu83ibavcaf9cu83ibavcKf9cu83ibavczf9cu83ibav9cu83iwav9cu83ibaialfc9WfhDaicefgqarfhidnaeTmbcmcsawceSEhkcbhxcbhmcbhPcbhwcbhlindnaiaD9nmbc9:hoxikdndnaqRbbgoc;Ve0mbavc;abfalaocu7gscl4fcsGcitfgzydlhrazydbhzdnaocsGgHak9pmbavawasfcsGcdtfydbaxaHEhoaHThsdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkaxasfhxcdhHavawcdtfaoBdbawasfhwcehsalhOxdkdndnaHcsSmbaHc987aHamffcefhoxekaicefhoai8SbbgHcFeGhsdndnaHcu9mmbaohixekaicvfhiascFbGhscrhHdninao8SbbgOcFbGaHtasVhsaOcu9kmeaocefhoaHcrfgHc8J9hmbxdkkaocefhikasce4cbasceG9R7amfhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhHavawcdtfaoBdbcehsawcefhwalhOaohmxekdnaocpe0mbaxcefgHavawaDaocsGfRbbgocl49RcsGcdtfydbaocz6gzEhravawao9RcsGcdtfydbaHazfgAaocsGgHEhoaHThCdndnadcd9hmbabaPcetfgHax87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHaxBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfaxBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgOaxBdlaOarBdbavawazfgwcsGcdtfaoBdbalcefcsGhOawaCfhwaxhzaAaCfhxxekaxcbaiRbbgOEgzaoc;:eSgHfhraOcsGhCaOcl4hAdndnaOcs0mbarcefhoxekarhoavawaA9RcsGcdtfydbhrkdndnaCmbaocefhxxekaohxavawaO9RcsGcdtfydbhokdndnaHTmbaicefhHxekaicdfhHai8SbegscFeGhzdnascu9kmbaicofhXazcFbGhzcrhidninaH8SbbgscFbGaitazVhzascu9kmeaHcefhHaicrfgic8J9hmbkaXhHxekaHcefhHkazce4cbazceG9R7amfgmhzkdndnaAcsSmbaHhsxekaHcefhsaH8SbbgicFeGhrdnaicu9kmbaHcvfhXarcFbGhrcrhidninas8SbbgHcFbGaitarVhraHcu9kmeascefhsaicrfgic8J9hmbkaXhsxekascefhskarce4cbarceG9R7amfgmhrkdndnaCcsSmbashixekascefhias8SbbgocFeGhHdnaocu9kmbascvfhXaHcFbGhHcrhodninai8SbbgscFbGaotaHVhHascu9kmeaicefhiaocrfgoc8J9hmbkaXhixekaicefhikaHce4cbaHceG9R7amfgmhokdndnadcd9hmbabaPcetfgHaz87ebaHclfao87ebaHcdfar87ebxekabaPcdtfgHazBdbaHcwfaoBdbaHclfarBdbkcdhsavawcdtfazBdbavawcefgwcsGcdtfarBdbcihHavc;abfalcitfgXazBdlaXarBdbavawaOcz6aAcsSVfgwcsGcdtfaoBdbawaCTaCcsSVfhwalcefcsGhOkaqcefhqavc;abfaOcitfgOarBdlaOaoBdbavc;abfalasfcsGcitfgraoBdlarazBdbawcsGhwalaHfcsGhlaPcifgPae6mbkkcbc99aiaDSEhokavc;aef8Kjjjjbaok:flevu8Jjjjjbcz9Rhvc9:hodnaecvfal0mbcuhoaiRbbc;:eGc;qe9hmbav9cb83iwaicefhraialfc98fhwdnaeTmbdnadcdSmbcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcdtfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfglBdbaoalBdbaDcefgDae9hmbxdkkcbhDindnaraw6mbc9:skarcefhoar8SbbglcFeGhidndnalcu9mmbaohrxekarcvfhraicFbGhicrhldninao8SbbgdcFbGaltaiVhiadcu9kmeaocefhoalcrfglc8J9hmbxdkkaocefhrkabaDcetfaic8Etc8F91aicd47avcwfaiceGcdtVgoydbfgl87ebaoalBdbaDcefgDae9hmbkkcbc99arawSEhokaok:wPliuo97eue978Jjjjjbca9Rhiaec98Ghldndnadcl9hmbdnalTmbcbhvabhdinadadpbbbgocKp:RecKp:Sep;6egraocwp:RecKp:Sep;6earp;Geaoczp:RecKp:Sep;6egwp;Gep;Kep;LegDpxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgkp9op9rp;Kegrpxbb;:9cbb;:9cbb;:9cbb;:9cararp;MeaDaDp;Meawaqawakp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFbbbFbbbFbbbFbbbp9oaopxbbbFbbbFbbbFbbbFp9op9qarawp;Meaqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaDawp;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbadczfhdavclfgval6mbkkalaeSmeaipxbbbbbbbbbbbbbbbbgqpklbaiabalcdtfgdaeciGglcdtgv;8qbbdnalTmbaiaipblbgocKp:RecKp:Sep;6egraocwp:RecKp:Sep;6earp;Geaoczp:RecKp:Sep;6egwp;Gep;Kep;LegDaqp:2egqarpxbbbjbbbjbbbjbbbjgkp9op9rp;Kegrpxbb;:9cbb;:9cbb;:9cbb;:9cararp;MeaDaDp;Meawaqawakp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFbbbFbbbFbbbFbbbp9oaopxbbbFbbbFbbbFbbbFp9op9qarawp;Meaqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaDawp;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpklbkadaiav;8qbbskdnalTmbcbhvabhdinadczfgxaxpbbbgopxbbbbbbFFbbbbbbFFgkp9oadpbbbgDaopmbediwDqkzHOAKY8AEgwczp:Reczp:Sep;6egraDaopmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eawczp:Sep;6egwp;Gearp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgmp9op9rp;Kegrpxb;:FSb;:FSb;:FSb;:FSararp;Meaoaop;Meawaqawamp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFFbbFFbbFFbbFFbbp9oaoawp;Meaqp;Keczp:Rep9qgoarawp;Meaqp;KepxFFbbFFbbFFbbFFbbp9ogrpmwDKYqk8AExm35Ps8E8Fp9qpkbbadaDakp9oaoarpmbezHdiOAlvCXorQLp9qpkbbadcafhdavclfgval6mbkkalaeSmbaiaeciGgvcitgdfcbcaad9R;8kbaiabalcitfglad;8qbbdnavTmbaiaipblzgopxbbbbbbFFbbbbbbFFgkp9oaipblbgDaopmbediwDqkzHOAKY8AEgwczp:Reczp:Sep;6egraDaopmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eawczp:Sep;6egwp;Gearp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egqarpxbbbjbbbjbbbjbbbjgmp9op9rp;Kegrpxb;:FSb;:FSb;:FSb;:FSararp;Meaoaop;Meawaqawamp9op9rp;Kegrarp;Mep;Kep;Kep;Jep;Negwp;Mepxbbn0bbn0bbn0bbn0gqp;KepxFFbbFFbbFFbbFFbbp9oaoawp;Meaqp;Keczp:Rep9qgoarawp;Meaqp;KepxFFbbFFbbFFbbFFbbp9ogrpmwDKYqk8AExm35Ps8E8Fp9qpklzaiaDakp9oaoarpmbezHdiOAlvCXorQLp9qpklbkalaiad;8qbbkk;4wllue97euv978Jjjjjbc8W9Rhidnaec98GglTmbcbhvabhoinaiaopbbbgraoczfgwpbbbgDpmlvorxmPsCXQL358E8Fgqczp:Segkclp:RepklbaopxbbjZbbjZbbjZbbjZpx;Zl81Z;Zl81Z;Zl81Z;Zl81Zakpxibbbibbbibbbibbbp9qp;6ep;NegkaraDpmbediwDqkzHOAKY8AEgrczp:Reczp:Sep;6ep;MegDaDp;Meakarczp:Sep;6ep;Megxaxp;Meakaqczp:Reczp:Sep;6ep;Megqaqp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jepxb;:FSb;:FSb;:FSb;:FSgkp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbgmp9oaxakp;Mearp;Keczp:Rep9qgxaDakp;Mearp;Keamp9oaqakp;Mearp;Keczp:Rep9qgkpmbezHdiOAlvCXorQLgrp5baipblbpEb:T:j83ibaocwfarp5eaipblbpEe:T:j83ibawaxakpmwDKYqk8AExm35Ps8E8Fgkp5baipblbpEd:T:j83ibaocKfakp5eaipblbpEi:T:j83ibaocafhoavclfgval6mbkkdnalaeSmbaiaeciGgvcitgofcbcaao9R;8kbaiabalcitfgwao;8qbbdnavTmbaiaipblbgraipblzgDpmlvorxmPsCXQL358E8Fgqczp:Segkclp:RepklaaipxbbjZbbjZbbjZbbjZpx;Zl81Z;Zl81Z;Zl81Z;Zl81Zakpxibbbibbbibbbibbbp9qp;6ep;NegkaraDpmbediwDqkzHOAKY8AEgrczp:Reczp:Sep;6ep;MegDaDp;Meakarczp:Sep;6ep;Megxaxp;Meakaqczp:Reczp:Sep;6ep;Megqaqp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jepxb;:FSb;:FSb;:FSb;:FSgkp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbgmp9oaxakp;Mearp;Keczp:Rep9qgxaDakp;Mearp;Keamp9oaqakp;Mearp;Keczp:Rep9qgkpmbezHdiOAlvCXorQLgrp5baipblapEb:T:j83ibaiarp5eaipblapEe:T:j83iwaiaxakpmwDKYqk8AExm35Ps8E8Fgkp5baipblapEd:T:j83izaiakp5eaipblapEi:T:j83iKkawaiao;8qbbkk:Pddiue978Jjjjjbc;ab9Rhidnadcd4ae2glc98GgvTmbcbheabhdinadadpbbbgocwp:Recwp:Sep;6eaocep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbadczfhdaeclfgeav6mbkkdnavalSmbaialciGgecdtgdVcbc;abad9R;8kbaiabavcdtfgvad;8qbbdnaeTmbaiaipblbgocwp:Recwp:Sep;6eaocep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepklbkavaiad;8qbbkk9teiucbcbydj1jjbgeabcifc98GfgbBdj1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkkebcjwklz:Dbb",t=new Uint8Array([0,97,115,109,1,0,0,0,1,4,1,96,0,0,3,3,2,0,0,5,3,1,0,1,12,1,0,10,22,2,12,0,65,0,65,0,65,0,252,10,0,0,11,7,0,65,0,253,15,26,11]),i=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var a=WebAssembly.validate(t)?A(e):A(n),s,r=WebAssembly.instantiate(a,{}).then(function(h){s=h.instance,s.exports.__wasm_call_ctors()});function A(h){for(var I=new Uint8Array(h.length),E=0;E<h.length;++E){var b=h.charCodeAt(E);I[E]=b>96?b-97:b>64?b-39:b+4}for(var C=0,E=0;E<h.length;++E)I[C++]=I[E]<60?i[I[E]]:(I[E]-60)*64+I[++E];return I.buffer.slice(0,C)}function o(h,I,E,b,C,M,v){var w=h.exports.sbrk,B=b+3&-4,x=w(B*C),D=w(M.length),T=new Uint8Array(h.exports.memory.buffer);T.set(M,D);var P=I(x,b,C,D,M.length);if(P==0&&v&&v(x,B,C),E.set(T.subarray(x,x+b*C)),w(x-w(0)),P!=0)throw new Error("Malformed buffer data: "+P)}var c={NONE:"",OCTAHEDRAL:"meshopt_decodeFilterOct",QUATERNION:"meshopt_decodeFilterQuat",EXPONENTIAL:"meshopt_decodeFilterExp"},l={ATTRIBUTES:"meshopt_decodeVertexBuffer",TRIANGLES:"meshopt_decodeIndexBuffer",INDICES:"meshopt_decodeIndexSequence"},d=[],m=0;function u(h){var I={object:new Worker(h),pending:0,requests:{}};return I.object.onmessage=function(E){var b=E.data;I.pending-=b.count,I.requests[b.id][b.action](b.value),delete I.requests[b.id]},I}function f(h){for(var I="self.ready = WebAssembly.instantiate(new Uint8Array(["+new Uint8Array(a)+"]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = "+g.name+";"+o.toString()+g.toString(),E=new Blob([I],{type:"text/javascript"}),b=URL.createObjectURL(E),C=d.length;C<h;++C)d[C]=u(b);for(var C=h;C<d.length;++C)d[C].object.postMessage({});d.length=h,URL.revokeObjectURL(b)}function p(h,I,E,b,C){for(var M=d[0],v=1;v<d.length;++v)d[v].pending<M.pending&&(M=d[v]);return new Promise(function(w,B){var x=new Uint8Array(E),D=++m;M.pending+=h,M.requests[D]={resolve:w,reject:B},M.object.postMessage({id:D,count:h,size:I,source:x,mode:b,filter:C},[x.buffer])})}function g(h){var I=h.data;if(!I.id)return self.close();self.ready.then(function(E){try{var b=new Uint8Array(I.count*I.size);o(E,E.exports[I.mode],b,I.count,I.size,I.source,E.exports[I.filter]),self.postMessage({id:I.id,count:I.count,action:"resolve",value:b},[b.buffer])}catch(C){self.postMessage({id:I.id,count:I.count,action:"reject",value:C})}})}return{ready:r,supported:!0,useWorkers:function(h){f(h)},decodeVertexBuffer:function(h,I,E,b,C){o(s,s.exports.meshopt_decodeVertexBuffer,h,I,E,b,s.exports[c[C]])},decodeIndexBuffer:function(h,I,E,b){o(s,s.exports.meshopt_decodeIndexBuffer,h,I,E,b)},decodeIndexSequence:function(h,I,E,b){o(s,s.exports.meshopt_decodeIndexSequence,h,I,E,b)},decodeGltfBuffer:function(h,I,E,b,C,M){o(s,s.exports[l[C]],h,I,E,b,s.exports[c[M]])},decodeGltfBufferAsync:function(h,I,E,b,C){return d.length>0?p(h,I,E,l[b],c[C]):r.then(function(){var M=new Uint8Array(h*I);return o(s,s.exports[l[b]],M,h,I,E,s.exports[c[C]]),M})}}})();var ao=(function(){var n="b9H79Tebbbe9Hk9Geueu9Geub9Gbb9Gsuuuuuuuuuuuu99uueu9Gvuuuuub9Gvuuuuue999Gquuuuuuu99uueu9Gwuuuuuu99ueu9Giuuue999Gluuuueu9GiuuueuizsdilvoirwDbqqbeqlve9Weiiviebeoweuecj:Pdkr:Tewo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bbz9TW79O9V9Wt9F79P9T9W29P9M95bl8E9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9OcttV9P9I91tW7bvQ9TW79O9V9Wt9F79P9T9W29P9M959q9V9P9Ut7boX9TW79O9V9Wt9F79P9T9W29P9M959t9J9H2Wbra9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9Wbwl79IV9RbDDwebcekdmxq;UMesdbk:kfvKue99euY99Qu8Jjjjjbc;W;qb9Rgs8Kjjjjbcbhzascxfcbc;Kbz:ljjjb8AdnabaeSmbabaeadcdtz:kjjjb8AkdnamcdGTmbalcrfci4gHcbyd;S1jjbHjjjjbbheascxfasyd2gOcdtfaeBdbasaOcefBd2aecbaHz:ljjjbhAcbhlcbhednadTmbcbhlabheadhHinaAaeydbgOci4fgCaCRbbgCceaOcrGgOtV86bbaCcu7aO4ceGalfhlaeclfheaHcufgHmbkcualcdtalcFFFFi0Ehekaecbyd;S1jjbHjjjjbbhzascxfasyd2gecdtfazBdbasaecefBd2alcd4alfhOcehHinaHgecethHaeaO6mbkcbhXcuaecdtgOaecFFFFi0Ecbyd;S1jjbHjjjjbbhHascxfasyd2gCcdtfaHBdbasaCcefBd2aHcFeaOz:ljjjbhQdnadTmbaecufhCcbhLinabaXcdtfgKydbgAc:v;t;h;Ev2hOcbhedndninaQaOaCGgOcdtfgYydbgHcuSmeazaHcdtfydbaASmdaecefgeaOfhOaeaC9nmbxdkkazaLcdtfaABdbaYaLBdbaLhHaLcefhLkaKaHBdbaXcefgXad9hmbkkaQcbyd;O1jjbH:bjjjbbasasyd2cufBd2kcualcefgecdtaecFFFFi0Ecbyd;S1jjbHjjjjbbh8Aascxfasyd2gecdtfa8ABdbasa8ABdlasaecefBd2cuadcitadcFFFFe0Ecbyd;S1jjbHjjjjbbhEascxfasyd2gecdtfaEBdbasaEBdwasaecefBd2asclfabadalcbz:cjjjbcualcdtg3alcFFFFi0Eg5cbyd;S1jjbHjjjjbbhQascxfasyd2gecdtfaQBdbasaecefBd2a5cbyd;S1jjbHjjjjbbh8Eascxfasyd2gecdtfa8EBdbasaecefBd2alcd4alfhOcehHinaHgecethHaeaO6mbkcbhLcuaecdtgOaecFFFFi0Ecbyd;S1jjbHjjjjbbhHascxfasyd2gCcdtfaHBdbasaCcefBd2aHcFeaOz:ljjjbhXdnalTmbavcd4hCaecufhHinaLhednazTmbazaLcdtfydbhekaiaeaC2cdtfgeydlgOcH4aO7c:F:b:DD2aeydbgOcH4aO7c;D;O:B8J27aeydwgecH4ae7c:3F;N8N27aHGheaLcdth8FdndndndndnazTmbaza8FfhKcbhOinaXaecdtfgYydbgAcuSmlaiazaAcdtfydbaC2cdtfaiaKydbaC2cdtfcxz:ojjjbTmiaOcefgOaefaHGheaOaH9nmbxdkkaiaLaC2cdtfhKcbhOinaXaecdtfgYydbgAcuSmiaiaAaC2cdtfaKcxz:ojjjbTmdaOcefgOaefaHGheaOaH9nmbkkcbhYkaYydbgecu9hmekaYaLBdbaLhekaQa8FfaeBdbaLcefgLal9hmbkcbhea8EhHinaHaeBdbaHclfhHalaecefge9hmbkcbheaQhHa8EhOindnaeaHydbgCSmbaOa8EaCcdtfgCydbBdbaCaeBdbkaHclfhHaOclfhOalaecefge9hmbkkcbhaaXcbyd;O1jjbH:bjjjbbasasyd2cufBd2alcbyd;S1jjbHjjjjbbhXascxfasyd2gecdtfaXBdbasaecefBd2a5cbyd;S1jjbHjjjjbbheascxfasyd2gHcdtfaeBdbasaHcefBd2a5cbyd;S1jjbHjjjjbbhHascxfasyd2gOcdtfaHBdbasaOcefBd2aecFea3z:ljjjbhhaHcFea3z:ljjjbhgdnalTmbaEcwfh8Jindna8AaagOcefgacdtfydbgCa8AaOcdtgefydbgHSmbaCaH9Rh8FaEaHcitfh3agaefh8KahaefhLcbhAindndna3aAcitfydbgYaO9hmbaLaOBdba8KaOBdbxekdna8AaYcdtg8LfgeclfydbgHaeydbgeSmbaEaecitgCfydbaOSmeaHae9Rh8Maecu7aHfhKa8JaCfhHcbheinaKaeSmeaecefheaHydbhCaHcwfhHaCaO9hmbkaea8M6mekaga8LfgeaOaYaeydbcuSEBdbaLaYaOaLydbcuSEBdbkaAcefgAa8F9hmbkkaaal9hmbkaQhHa8EhOaghCahhAcbheindndnaeaHydbgY9hmbdnaeaOydbgY9hmbaAydbhYdnaCydbgKcu9hmbaYcu9hmbaXaefcb86bbxikaXaefhLdnaeaKSmbaeaYSmbaLce86bbxikaLcl86bbxdkdnaea8EaYcdtgKfydb9hmbdnaCydbgLcuSmbaeaLSmbaAydbg8FcuSmbaea8FSmbagaKfydbg3cuSmba3aYSmbahaKfydbgKcuSmbaKaYSmbdnaQaLcdtfydbgYaQaKcdtfydb9hmbaYaQa8FcdtfydbgKSmbaKaQa3cdtfydb9hmbaXaefcd86bbxlkaXaefcl86bbxikaXaefcl86bbxdkaXaefcl86bbxekaXaefaXaYfRbb86bbkaHclfhHaOclfhOaCclfhCaAclfhAalaecefge9hmbkdnaqTmbdndnazTmbazheaQhHalhOindnaqaeydbfRbbTmbaXaHydbfcl86bbkaeclfheaHclfhHaOcufgOmbxdkkaQhealhHindnaqRbbTmbaXaeydbfcl86bbkaqcefhqaeclfheaHcufgHmbkkaQhealhOaXhHindnaXaeydbfRbbcl9hmbaHcl86bbkaeclfheaHcefhHaOcufgOmbkkamceGTmbaXhealhHindnaeRbbce9hmbaecl86bbkaecefheaHcufgHmbkkcualcx2alc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbhaascxfasyd2gecdtfaaBdbasaecefBd2aaaialavazz:djjjbh8NdndnaDmbcbhycbh8Jxekcbh8JawhecbhHindnaeIdbJbbbb9ETmbasc;Wbfa8JcdtfaHBdba8Jcefh8JkaeclfheaDaHcefgH9hmbkcua8Jal2gecdtaecFFFFi0Ecbyd;S1jjbHjjjjbbhyascxfasyd2gecdtfayBdbasaecefBd2alTmba8JTmbarcd4hLdnazTmba8JcdthicbhYayhKinaoazaYcdtfydbaL2cdtfhAasc;WbfheaKhHa8JhOinaHaAaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaHclfhHaOcufgOmbkaKaifhKaYcefgYal9hmbxdkka8JcdthicbhYayhKinaoaYaL2cdtfhAasc;WbfheaKhHa8JhOinaHaAaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaHclfhHaOcufgOmbkaKaifhKaYcefgYal9hmbkkcualc8S2gHalc;D;O;f8U0EgCcbyd;S1jjbHjjjjbbheascxfasyd2gOcdtfaeBdbasaOcefBd2aecbaHz:ljjjbhqdndndndna8JTmbaCcbyd;S1jjbHjjjjbbhvascxfasyd2gecdtfavBdbcehOasaecefBd2avcbaHz:ljjjb8Acua8Jal2gecltgHaecFFFFb0Ecbyd;S1jjbHjjjjbbhrascxfasyd2gecdtfarBdbasaecefBd2arcbaHz:ljjjb8AadmexikcbhvadTmecbhrkcbhAabhHindnaaaHclfydbgYcx2fgeIdbaaaHydbgKcx2fgOIdbg8P:tgIaaaHcwfydbgLcx2fgCIdlaOIdlg8R:tg8SNaCIdba8P:tgRaeIdla8R:tg8UN:tg8Va8VNa8UaCIdwaOIdwg8W:tg8XNa8SaeIdwa8W:tg8UN:tg8Sa8SNa8UaRNa8XaIN:tgIaINMM:rgRJbbbb9ETmba8VaR:vh8VaIaR:vhIa8SaR:vh8SkaqaQaKcdtfydbc8S2fgea8SaR:rgRa8SNNg8UaeIdbMUdbaeaIaRaINg8YNg8XaeIdlMUdlaea8VaRa8VNg8ZNg80aeIdwMUdwaea8Ya8SNg8YaeIdxMUdxaea8Za8SNg81aeIdzMUdzaea8ZaINg8ZaeIdCMUdCaea8SaRa8Va8WNa8Sa8PNa8RaINMM:mg8RNg8PNg8SaeIdKMUdKaeaIa8PNgIaeId3MUd3aea8Va8PNg8VaeIdaMUdaaea8Pa8RNg8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaYcdtfydbc8S2fgea8UaeIdbMUdbaea8XaeIdlMUdlaea80aeIdwMUdwaea8YaeIdxMUdxaea81aeIdzMUdzaea8ZaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaLcdtfydbc8S2fgea8UaeIdbMUdbaea8XaeIdlMUdlaea80aeIdwMUdwaea8YaeIdxMUdxaea81aeIdzMUdzaea8ZaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdyaHcxfhHaAcifgAad6mbkcbhiabhKinabaicdtfhYcbhHinaXaYaHc:G1jjbfydbcdtfydbgOfRbbhedndnaXaKaHfydbgCfRbbgAc99fcFeGcpe0mbaeceSmbaecd9hmekdnaAcufcFeGce0mbahaCcdtfydbaO9hmekdnaecufcFeGce0mbagaOcdtfydbaC9hmekdnaAcv2aefcj1jjbfRbbTmbaQaOcdtfydbaQaCcdtfydb0mekJbbacJbbacJbbjZaeceSEaAceSEh8ZdnaaaYaHc:K1jjbfydbcdtfydbcx2fgeIdwaaaCcx2fgAIdwg8R:tg8VaaaOcx2fgLIdwa8R:tg8Sa8SNaLIdbaAIdbg8W:tgIaINaLIdlaAIdlg8U:tgRaRNMMg8PNa8Va8SNaeIdba8W:tg80aINaRaeIdla8U:tg8YNMMg8Xa8SN:tg8Va8VNa80a8PNa8XaIN:tg8Sa8SNa8Ya8PNa8XaRN:tgIaINMM:rgRJbbbb9ETmba8VaR:vh8VaIaR:vhIa8SaR:vh8SkaqaQaCcdtfydbc8S2fgea8Sa8Za8P:rNgRa8SNNg8XaeIdbMUdbaeaIaRaINg8ZNg80aeIdlMUdlaea8VaRa8VNg8PNg8YaeIdwMUdwaea8Za8SNg8ZaeIdxMUdxaea8Pa8SNg81aeIdzMUdzaea8PaINgBaeIdCMUdCaea8SaRa8Va8RNa8Sa8WNa8UaINMM:mg8RNg8PNg8SaeIdKMUdKaeaIa8PNgIaeId3MUd3aea8Va8PNg8VaeIdaMUdaaea8Pa8RNg8PaeId8KMUd8KaeaRaeIdyMUdyaqaQaOcdtfydbc8S2fgea8XaeIdbMUdbaea80aeIdlMUdlaea8YaeIdwMUdwaea8ZaeIdxMUdxaea81aeIdzMUdzaeaBaeIdCMUdCaea8SaeIdKMUdKaeaIaeId3MUd3aea8VaeIdaMUdaaea8PaeId8KMUd8KaeaRaeIdyMUdykaHclfgHcx9hmbkaKcxfhKaicifgiad6mbkdna8JTmbcbhKinJbbbbh8WaaabaKcdtfgeclfydbgLcx2fgHIdwaaaeydbgicx2fgOIdwg8Y:tgIaINaHIdbaOIdbg81:tg8Va8VNaHIdlaOIdlgB:tgRaRNMMg8Zaaaecwfydbg8Fcx2fgeIdwa8Y:tg8PNaIaIa8PNa8VaeIdba81:tg8RNaRaeIdlaB:tg8UNMMg8SN:tJbbbbJbbjZa8Za8Pa8PNa8Ra8RNa8Ua8UNMMg80Na8Sa8SN:tg8X:va8XJbbbb9BEg8XNh83a80aINa8Pa8SN:ta8XNhUa8Za8UNaRa8SN:ta8XNh85a80aRNa8Ua8SN:ta8XNh86a8Za8RNa8Va8SN:ta8XNh87a80a8VNa8Ra8SN:ta8XNh88a8Va8UNa8RaRN:tg8Sa8SNaRa8PNa8UaIN:tg8Sa8SNaIa8RNa8Pa8VN:tg8Sa8SNMM:rJbbbZNh8Sayaia8J2g3cdtfhHaya8Fa8J2gwcdtfhOayaLa8J2g8LcdtfhCa8Y:mh89aB:mh8:a81:mhZcbhAa8JhYJbbbbh8UJbbbbh8XJbbbbh8ZJbbbbh80Jbbbbh8YJbbbbh81JbbbbhBJbbbbhnJbbbbhcinasc;WbfaAfgecwfa8SaUaCIdbaHIdbg8P:tgRNa83aOIdba8P:tg8RNMgINUdbaeclfa8Sa86aRNa85a8RNMg8VNUdbaea8Sa88aRNa87a8RNMgRNUdbaecxfa8Sa89aINa8:a8VNa8PaZaRNMMMg8PNUdba8SaIa8VNNa80Mh80a8SaIaRNNa8YMh8Ya8Sa8VaRNNa81Mh81a8Sa8Pa8PNNa8WMh8Wa8SaIa8PNNa8UMh8Ua8Sa8Va8PNNa8XMh8Xa8SaRa8PNNa8ZMh8Za8SaIaINNaBMhBa8Sa8Va8VNNanMhna8SaRaRNNacMhcaHclfhHaCclfhCaOclfhOaAczfhAaYcufgYmbkavaic8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyavaLc8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyava8Fc8S2fgeacaeIdbMUdbaeanaeIdlMUdlaeaBaeIdwMUdwaea81aeIdxMUdxaea8YaeIdzMUdzaea80aeIdCMUdCaea8ZaeIdKMUdKaea8XaeId3MUd3aea8UaeIdaMUdaaea8WaeId8KMUd8Kaea8SaeIdyMUdyara3cltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkara8LcltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkarawcltfhYcbhHa8JhCinaYaHfgeasc;WbfaHfgOIdbaeIdbMUdbaeclfgAaOclfIdbaAIdbMUdbaecwfgAaOcwfIdbaAIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaCcufgCmbkaKcifgKad6mbkkcbhOxekcehOcbhrkcbh8FdndnamcwGg9cmbJbbbbh8ZcbhJcbhocbhCxekcbhea5cbyd;S1jjbHjjjjbbhCascxfasyd2gHcdtfaCBdbasaHcefBd2dnalTmbaChHinaHaeBdbaHclfhHalaecefge9hmbkkdnaOmbcbhiinabaicdtfhLcbhKinaQaLaKcdtgec:G1jjbfydbcdtfydbcdtfydbhHdnaCaQaLaefydbcdtfydbgOcdtfgAydbgeaOSmbinaAaCaegOcdtfgYydbgeBdbaYhAaOae9hmbkkdnaCaHcdtfgAydbgeaHSmbinaAaCaegHcdtfgYydbgeBdbaYhAaHae9hmbkkdnaOaHSmbaCaOaHaOaH0EcdtfaOaHaOaH6EBdbkaKcefgKci9hmbkaicifgiad6mbkkcbhJdnalTmbcbhYindnaQaYcdtgefydbaY9hmbaYhHdnaCaefgKydbgeaYSmbaKhOinaOaCaegHcdtfgAydbgeBdbaAhOaHae9hmbkkaKaHBdbkaYcefgYal9hmbkcbheaQhOaChHcbhJindndnaeaOydbgA9hmbdnaeaHydbgA9hmbaHaJBdbaJcefhJxdkaHaCaAcdtfydbBdbxekaHaCaAcdtfydbBdbkaOclfhOaHclfhHalaecefge9hmbkkcuaJcltgeaJcjjjjiGEcbyd;S1jjbHjjjjbbhoascxfasyd2gHcdtfaoBdbasaHcefBd2aocbaez:ljjjbhAdnalTmbaChOaahealhYinaecwfIdbh8SaeclfIdbhIaAaOydbcltfgHaeIdbaHIdbMUdbaHclfgKaIaKIdbMUdbaHcwfgKa8SaKIdbMUdbaHcxfgHaHIdbJbbjZMUdbaOclfhOaecxfheaYcufgYmbkkdnaJTmbaAheaJhHinaecxfgOIdbh8SaOcbBdbaeaeIdbJbbbbJbbjZa8S:va8SJbbbb9BEg8SNUdbaeclfgOa8SaOIdbNUdbaecwfgOa8SaOIdbNUdbaeczfheaHcufgHmbkkdnalTmbaChOaahealhYinaAaOydbcltfgHcxfgKaecwfIdbaHcwfIdb:tg8Sa8SNaeIdbaHIdb:tg8Sa8SNaeclfIdbaHclfIdb:tg8Sa8SNMMg8SaKIdbgIaIa8S9DEUdbaOclfhOaecxfheaYcufgYmbkkdnaJmbcbhJJFFuuh8ZxekaAcxfheaAhHaJhOinaHaeIdbUdbaeczfheaHclfhHaOcufgOmbkJFFuuh8ZaAheaJhHinaeIdbg8Sa8Za8Za8S9EEh8ZaeclfheaHcufgHmbkkasydlh9ednalTmba9eclfhea9eydbhAaXhHalhYcbhOincbaeydbgKaA9RaHRbbcpeGEaOfhOaHcefhHaeclfheaKhAaYcufgYmbkaOce4h8Fkcuada8F9RcifgTcx2aTc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbhDascxfasyd2gecdtfaDBdbasaecefBd2cuaTcdtaTcFFFFi0Ecbyd;S1jjbHjjjjbbhSascxfasyd2gecdtfaSBdbasaecefBd2a5cbyd;S1jjbHjjjjbbh8Mascxfasyd2gecdtfa8MBdbasaecefBd2alcbyd;S1jjbHjjjjbbh9hascxfasyd2gecdtfa9hBdbasaecefBd2axaxNa8NJbbjZamclGEg83a83N:vhcJbbbbhndnadak9nmbdnaTci6mba8Jclth9iaDcwfh6JbbbbhBJbbbbhninasclfabadalaQz:cjjjbabh8FcbhEcbh5inaba5cdtfh3cbheindnaQa8FaefydbgOcdtgifydbgYaQa3aec:W1jjbfydbcdtfydbgHcdtgwfydbgKSmbaXaHfRbbgLcv2aXaOfRbbgAfc;a1jjbfRbbg8AaAcv2aLfg8Lc;a1jjbfRbbg8KVcFeGTmbdnaKaY9nmba8Lcj1jjbfRbbcFeGmekaAcufhYdnaAaL9hmbaYcFeGce0mbahaifydbaH9hmekdndnaAclSmbaLcl9hmekdnaYcFeGce0mbahaifydbaH9hmdkaLcufcFeGce0mbagawfydbaO9hmekaDaEcx2fgAaHaOa8KcFeGgYEBdlaAaOaHaYEBdbaAaYa8AGcb9hBdwaEcefhEkaeclfgecx9hmbkdna5cifg5ad9pmba8Fcxfh8FaEcifaT9nmekkaETmdcbhiinJbbbbJbbjZaqaQaDaicx2fgAydlgKaAydbgYaAydwgHEgLcdtfydbc8S2fgeIdyg8S:va8SJbbbb9BEaeIdwaaaYaKaHEg8Fcx2fgHIdwgRNaeIdzaHIdbg8PNaeIdaMg8Sa8SMMaRNaeIdlaHIdlg8RNaeIdCaRNaeId3Mg8Sa8SMMa8RNaeIdba8PNaeIdxa8RNaeIdKMg8Sa8SMMa8PNaeId8KMMM:lNh80JbbbbJbbjZaqaQaYcdtfydbc8S2fgeIdyg8S:va8SJbbbb9BEaeIdwaaaKcx2fgHIdwg8VNaeIdzaHIdbg8WNaeIdaMg8Sa8SMMa8VNaeIdlaHIdlg8UNaeIdCa8VNaeId3Mg8Sa8SMMa8UNaeIdba8WNaeIdxa8UNaeIdKMg8Sa8SMMa8WNaeId8KMMM:lNh8YaAcwfh3aAclfhwdna8JTmbavaYc8S2fgOIdwa8VNaOIdza8WNaOIdaMg8Sa8SMMa8VNaOIdla8UNaOIdCa8VNaOId3Mg8Sa8SMMa8UNaOIdba8WNaOIdxa8UNaOIdKMg8Sa8SMMa8WNaOId8KMMMh8SayaKa8J2cdtfhHaraYa8J2cltfheaOIdyh8Xa8JhOinaHIdbgIaIa8XNaecxfIdba8VaecwfIdbNa8WaeIdbNa8UaeclfIdbNMMMgIaIM:tNa8SMh8SaHclfhHaeczfheaOcufgOmbkavaLc8S2fgOIdwaRNaOIdza8PNaOIdaMgIaIMMaRNaOIdla8RNaOIdCaRNaOId3MgIaIMMa8RNaOIdba8PNaOIdxa8RNaOIdKMgIaIMMa8PNaOId8KMMMhIaya8Fa8J2cdtfhHaraLa8J2cltfheaOIdyh8Wa8JhOinaHIdbg8Va8Va8WNaecxfIdbaRaecwfIdbNa8PaeIdbNa8RaeclfIdbNMMMg8Va8VM:tNaIMhIaHclfhHaeczfheaOcufgOmbka80aI:lMh80a8Ya8S:lMh8YkawaKa8Fa8Ya809FgeEBdbaAaYaLaeEBdba3a8Ya80aeEUdbaicefgiaE9hmbkasc;Wbfcbcj;qbz:ljjjb8Aa6heaEhHinasc;WbfaeydbcA4cF8FGgOcFAaOcFA6EcdtfgOaOydbcefBdbaecxfheaHcufgHmbkcbhecbhHinasc;WbfaefgOydbhAaOaHBdbaAaHfhHaeclfgecj;qb9hmbkcbhea6hHinasc;WbfaHydbcA4cF8FGgOcFAaOcFA6EcdtfgOaOydbgOcefBdbaSaOcdtfaeBdbaHcxfhHaEaecefge9hmbkadak9RgOci9Uh9kdnalTmbcbhea8MhHinaHaeBdbaHclfhHalaecefge9hmbkkcbh0a9hcbalz:ljjjbh9maOcO9Uh9na9kce4h9oasydwh9pcbh8KcbhwdninaDaSawcdtfydbcx2fg3Idwg8Sac9Emea8Ka9k9pmeJFFuuhIdna9oaE9pmbaDaSa9ocdtfydbcx2fIdwJbb;aZNhIkdna8SaI9ETmba8San9ETmba8Ka9n0mdkdna9maQa3ydlgicdtg9qfydbgAfg9rRbba9maQa3ydbgLcdtg9sfydbgHfg9tRbbVmbaXaLfRbbh9udna9eaHcdtfgeclfydbgOaeydbgeSmbaOae9RhKa9paecitfheaaaAcx2fg8Lcwfh5a8Lclfh9vaaaHcx2fg8Acwfh9wa8Aclfh9xcbhHceh8Fdnindna8MaeydbcdtfydbgOaASmba8MaeclfydbcdtfydbgYaASmbaOaYSmbaaaYcx2fgYIdbaaaOcx2fgOIdbg8V:tg8Sa9xIdbaOIdlgR:tg8WNa8AIdba8V:tg8UaYIdlaR:tgIN:tg8Pa8Sa9vIdbaR:tg8XNa8LIdba8V:tg80aIN:tgRNaIa9wIdbaOIdwg8R:tg8YNa8WaYIdwa8R:tg8VN:tg8WaIa5Idba8R:tg81Na8Xa8VN:tgINa8Va8UNa8Ya8SN:tg8Ra8Va80Na81a8SN:tg8SNMMa8Pa8PNa8Wa8WNa8Ra8RNMMaRaRNaIaINa8Sa8SNMMN:rJbbj8:N9FmdkaecwfheaHcefgHaK6h8FaKaH9hmbkka8FceGTmba9ocefh9oxeka3cwfhHdndndndna9uc9:fPdebdkaLheina8MaecdtgefaiBdba8EaefydbgeaL9hmbxikkdnagahaha9sfydbaiSEa8Ea9sfydbgLcdtfydbgecu9hmba8Ea9qfydbheka8Ma9sfaiBdbaehika8MaLcdtfaiBdbka9tce86bba9rce86bbaHIdbg8Sanana8S9DEhna0cefh0cecda9uceSEa8Kfh8KkawcefgwaE9hmbkka0TmddnalTmbcbhKcbhiindna8MaicdtgefydbgOaiSmbaQaOcdtfydbh8FdnaiaQaefydb9hg3mbaqa8Fc8S2fgeaqaic8S2fgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdyka8JTmbavaOc8S2fgeavaic8S2gwfgHIdbaeIdbMUdbaeaHIdlaeIdlMUdlaeaHIdwaeIdwMUdwaeaHIdxaeIdxMUdxaeaHIdzaeIdzMUdzaeaHIdCaeIdCMUdCaeaHIdKaeIdKMUdKaeaHId3aeId3MUd3aeaHIdaaeIdaMUdaaeaHId8KaeId8KMUd8KaeaHIdyaeIdyMUdya9iaO2hLarhHa8JhAinaHaLfgeaHaKfgOIdbaeIdbMUdbaeclfgYaOclfIdbaYIdbMUdbaecwfgYaOcwfIdbaYIdbMUdbaecxfgeaOcxfIdbaeIdbMUdbaHczfhHaAcufgAmbka3mbJbbbbJbbjZaqawfgeIdyg8S:va8SJbbbb9BEaeIdwaaa8Fcx2fgHIdwg8SNaeIdzaHIdbgINaeIdaMg8Va8VMMa8SNaeIdlaHIdlg8VNaeIdCa8SNaeId3Mg8Sa8SMMa8VNaeIdbaINaeIdxa8VNaeIdKMg8Sa8SMMaINaeId8KMMM:lNg8SaBaBa8S9DEhBkaKa9ifhKaicefgial9hmbkcbhHahheindnaeydbgOcuSmbdnaHa8MaOcdtgAfydbgO9hmbcuhOahaAfydbgAcuSmba8MaAcdtfydbhOkaeaOBdbkaeclfhealaHcefgH9hmbkcbhHagheindnaeydbgOcuSmbdnaHa8MaOcdtgAfydbgO9hmbcuhOagaAfydbgAcuSmba8MaAcdtfydbhOkaeaOBdbkaeclfhealaHcefgH9hmbkkaBana8JEhBcbhYabhecbhKindna8MaeydbcdtfydbgHa8MaeclfydbcdtfydbgOSmbaHa8MaecwfydbcdtfydbgASmbaOaASmbabaYcdtfgLaHBdbaLcwfaABdbaLclfaOBdbaYcifhYkaecxfheaKcifgKad6mbkdndna9cTmbaYak9nmba8ZaB9FTmbcbhdabhecbhHindnaoaCaeydbgOcdtfydbcdtfIdbaB9ETmbabadcdtfgAaOBdbaAclfaeclfydbBdbaAcwfaecwfydbBdbadcifhdkaecxfheaHcifgHaY6mbkJFFuuh8ZaJTmeaoheaJhHJFFuuh8SinaeIdbgIa8Sa8SaI9EEg8Va8SaIaB9EgOEh8Sa8Va8ZaOEh8ZaeclfheaHcufgHmbxdkkaYhdkadak0mbxdkkasclfabadalaQz:cjjjbkdndnadak0mbadhOxekdna9cmbadhOxekdna8Zac9FmbadhOxekina8ZJbb;aZNg8Saca8Sac9DEh8VJbbbbh8SdnaJTmbaoheaJhHinaeIdbgIa8SaIa8V9FEa8SaIa8S9EEh8SaeclfheaHcufgHmbkkcbhOabhecbhHindnaoaCaeydbgAcdtfydbcdtfIdba8V9ETmbabaOcdtfgYaABdbaYclfaeclfydbBdbaYcwfaecwfydbBdbaOcifhOkaecxfheaHcifgHad6mbkJFFuuh8ZdnaJTmbaoheaJhHJFFuuhIinaeIdbgRaIaIaR9EEg8PaIaRa8V9EgAEhIa8Pa8ZaAEh8ZaeclfheaHcufgHmbkkdnaOad9hmbadhOxdka8Sanana8S9DEhnaOak9nmeaOhda8Zac9FmbkkdnamcjjjjlGTmbazmbaOTmbcbhQabheinaXaeydbgAfRbbc3thKaecwfgLydbhHdndnahaAcdtg8FfydbaeclfgiydbgCSmbcbhYagaCcdtfydbaA9hmekcjjjj94hYkaeaKaYVaAVBdbaXaCfRbbc3thKdndnahaCcdtfydbaHSmbcbhYagaHcdtfydbaC9hmekcjjjj94hYkaiaKaYVaCVBdbaXaHfRbbc3thYdndnahaHcdtfydbaASmbcbhCaga8FfydbaH9hmekcjjjj94hCkaLaYaCVaHVBdbaecxfheaQcifgQaO6mbkkdnazTmbaOTmbaOheinabazabydbcdtfydbBdbabclfhbaecufgembkkdnaPTmbaPa83an:rNUdbkasyd2gecdtascxffc98fhHdninaeTmeaHydbcbyd;O1jjbH:bjjjbbaHc98fhHaecufhexbkkasc;W;qbf8KjjjjbaOk;Yieouabydlhvabydbclfcbaicdtz:ljjjbhoadci9UhrdnadTmbdnalTmbaehwadhDinaoalawydbcdtfydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbxdkkaehwadhDinaoawydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbkkdnaiTmbcbhDaohwinawydbhqawaDBdbawclfhwaqaDfhDaicufgimbkkdnadci6mbinaecwfydbhwaeclfydbhDaeydbhidnalTmbalawcdtfydbhwalaDcdtfydbhDalaicdtfydbhikavaoaicdtfgqydbcitfaDBdbavaqydbcitfawBdlaqaqydbcefBdbavaoaDcdtfgqydbcitfawBdbavaqydbcitfaiBdlaqaqydbcefBdbavaoawcdtfgwydbcitfaiBdbavawydbcitfaDBdlawawydbcefBdbaecxfhearcufgrmbkkabydbcbBdbk;Podvuv998Jjjjjbca9RgvcFFF;7rBd3av9cFFF;7;3FF:;Fb83dCavcFFF97Bdzav9cFFF;7FFF:;u83dwdnadTmbaicd4hodnabmbdnalTmbcbhrinaealarcdtfydbao2cdtfhwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkarcefgrad9hmbxikkaocdthrcbhwincbhiinavcCfaifgDaeaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkaearfheawcefgwad9hmbxdkkdnalTmbcbhrinabarcx2fgiaealarcdtfydbao2cdtfgwIdbUdbaiawIdlUdlaiawIdwUdwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkarcefgrad9hmbxdkkaocdthlcbhraehwinabarcx2fgiaearao2cdtfgDIdbUdbaiaDIdlUdlaiaDIdwUdwcbhiinavcCfaifgDawaifIdbgqaDIdbgkakaq9EEUdbavcwfaifgDaqaDIdbgkakaq9DEUdbaiclfgicx9hmbkawalfhwarcefgrad9hmbkkJbbbbavIdwavIdCgk:tgqaqJbbbb9DEgqavIdxavIdKgx:tgmamaq9DEgqavIdzavId3gm:tgPaPaq9DEhPdnabTmbadTmbJbbbbJbbjZaP:vaPJbbbb9BEhqinabaqabIdbak:tNUdbabclfgvaqavIdbax:tNUdbabcwfgvaqavIdbam:tNUdbabcxfhbadcufgdmbkkaPk8MbabaeadaialavcbcbcbcbcbaoarawaDz:bjjjbk8MbabaeadaialavaoarawaDaqakaxamaPz:bjjjbk:nCoDud99rue99lul998Jjjjjbc;Wb9Rgw8KjjjjbdndnarmbcbhDxekawcxfcbc;Kbz:ljjjb8Aawcuadcx2adc;v:Q;v:Qe0Ecbyd;S1jjbHjjjjbbgqBdxawceBd2aqaeadaicbz:djjjb8AawcuadcdtadcFFFFi0Egkcbyd;S1jjbHjjjjbbgxBdzawcdBd2adcd4adfhmceheinaegicetheaiam6mbkcbhPawcuaicdtgsaicFFFFi0Ecbyd;S1jjbHjjjjbbgzBdCawciBd2dndnar:ZgH:rJbbbZMgO:lJbbb9p9DTmbaO:Ohexekcjjjj94hekaicufhAc:bwhmcbhCadhXcbhQinaChLaeamgKcufaeaK9iEaPgDcefaeaD9kEhYdndnadTmbaYcuf:YhOaqhiaxheadhmindndnaiIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhCxekcjjjj94hCkaCcCthCdndnaiclfIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhExekcjjjj94hEkaEcqtaCVhCdndnaicwfIdbaONJbbbZMg8A:lJbbb9p9DTmba8A:OhExekcjjjj94hEkaeaCaEVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:ljjjbh3cbh5cbh8Eindna3axa8EcdtfydbgCcm4aC7c:v;t;h;Ev2gics4ai7aAGgmcdtfgEydbgecuSmbaeaCSmbcehiina3amaifaAGgmcdtfgEydbgecuSmeaicefhiaeaC9hmbkkaEaCBdba5aecuSfh5a8Ecefg8Ead9hmbxdkkazcFeasz:ljjjb8Acbh5kaDaYa5ar0giEhPaLa5aiEhCdna5arSmbaYaKaiEgmaP9Rcd9imbdndnaQcl0mbdnaX:ZgOaL:Zg8A:taY:Yg8FaD:Y:tgaa8FaK:Y:tgha5:ZggaH:tNNNaOaH:tahNa8Aag:tNa8AaH:taaNagaO:tNM:va8FMJbbbZMgO:lJbbb9p9DTmbaO:Ohexdkcjjjj94hexekaPamfcd9Theka5aXaiEhXaQcefgQcs9hmekkdndnaCmbcihicbhDxekcbhiawakcbyd;S1jjbHjjjjbbg8EBdKawclBd2aPcuf:Yh8AdndnadTmbaqhiaxheadhmindndnaiIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhCxekcjjjj94hCkaCcCthCdndnaiclfIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhExekcjjjj94hEkaEcqtaCVhCdndnaicwfIdba8ANJbbbZMgO:lJbbb9p9DTmbaO:OhExekcjjjj94hEkaeaCaEVBdbaicxfhiaeclfheamcufgmmbkazcFeasz:ljjjbh3cbhDcbh5inaxa5cdtgYfydbgCcm4aC7c:v;t;h;Ev2gics4ai7hecbhidndnina3aeaAGgmcdtfgEydbgecuSmednaxaecdtgEfydbaCSmbaicefgiamfheaiaA9nmekka8EaEfydbhixekaEa5BdbaDhiaDcefhDka8EaYfaiBdba5cefg5ad9hmbkcuaDc32giaDc;j:KM;jb0EhexekazcFeasz:ljjjb8AcbhDcbhekawaecbyd;S1jjbHjjjjbbgeBd3awcvBd2aecbaiz:ljjjbhEavcd4hxdnadTmbdnalTmbaxcdth3a8EhCalheaqhmadhAinaEaCydbc32fgiamIdbaiIdbMUdbaiamclfIdbaiIdlMUdlaiamcwfIdbaiIdwMUdwaiaeIdbaiIdxMUdxaiaeclfIdbaiIdzMUdzaiaecwfIdbaiIdCMUdCaiaiIdKJbbjZMUdKaCclfhCaea3fheamcxfhmaAcufgAmbxdkka8EhmaqheadhCinaEamydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiaiIdxJbbbbMUdxaiaiIdzJbbbbMUdzaiaiIdCJbbbbMUdCaiaiIdKJbbjZMUdKamclfhmaecxfheaCcufgCmbkkdnaDTmbaEhiaDheinaiaiIdbJbbbbJbbjZaicKfIdbgO:vaOJbbbb9BEgONUdbaiclfgmaOamIdbNUdbaicwfgmaOamIdbNUdbaicxfgmaOamIdbNUdbaiczfgmaOamIdbNUdbaicCfgmaOamIdbNUdbaic3fhiaecufgembkkcbhCawcuaDcdtgYaDcFFFFi0Egicbyd;S1jjbHjjjjbbgeBdaawcoBd2awaicbyd;S1jjbHjjjjbbg3Bd8KaecFeaYz:ljjjbh5dnadTmbJbbjZJbbjZa8A:vaPceSEaoNgOaONh8Aaxcdthxalheina8Aaec;C1jjbalEgmIdwaEa8EydbgAc32fgiIdC:tgOaONamIdbaiIdx:tgOaONamIdlaiIdz:tgOaONMMNaqcwfIdbaiIdw:tgOaONaqIdbaiIdb:tgOaONaqclfIdbaiIdl:tgOaONMMMhOdndna5aAcdtgifgmydbcuSmba3aifIdbaO9ETmekamaCBdba3aifaOUdbka8Eclfh8EaeaxfheaqcxfhqadaCcefgC9hmbkkaba5aYz:kjjjb8AcrhikaicdthiinaiTmeaic98fgiawcxffydbcbyd;O1jjbH:bjjjbbxbkkawc;Wbf8KjjjjbaDk:Odieui99iu8Jjjjjbca9RgicFFF;7rBd3ai9cFFF;7;3FF:;Fb83dCaicFFF97Bdzai9cFFF;7FFF:;u83dwdndnaembJbbjFhlJbbjFhvJbbjFhoxekadcd4cdthrcbhwincbhdinaicCfadfgDabadfIdbglaDIdbgvaval9EEUdbaicwfadfgDalaDIdbgvaval9DEUdbadclfgdcx9hmbkabarfhbawcefgwae9hmbkaiIdzaiId3:thoaiIdxaiIdK:thvaiIdwaiIdC:thlkJbbbbalalJbbbb9DEglavaval9DEglaoaoal9DEk9DeeuabcFeaicdtz:ljjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk9teiucbcbyd;W1jjbgeabcifc98GfgbBd;W1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd;W1jjbgeabcrfc94GfgbBd;W1jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd;W1jjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd;W1jjbfgdBd;W1jjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akk6eiucbhidnadTmbdninabRbbglaeRbbgv9hmeaecefheabcefhbadcufgdmbxdkkalav9Rhikaikk:bedbcjwk9Oeeebeebebbeeebebbbbbebebbbbbbbbbebbbdbbbbbbbebbbebbbdbbbbbbbbbbbeeeeebebbebbebebbbeebbbbbbbbbbbbbbbbbbbbbc;OwkxebbbdbbbjNbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(f){t=f.instance,t.exports.__wasm_call_ctors()});function a(f){for(var p=new Uint8Array(f.length),g=0;g<f.length;++g){var h=f.charCodeAt(g);p[g]=h>96?h-97:h>64?h-39:h+4}for(var I=0,g=0;g<f.length;++g)p[I++]=p[g]<60?e[p[g]]:(p[g]-60)*64+p[++g];return p.buffer.slice(0,I)}function s(f){if(!f)throw new Error("Assertion failed")}function r(f){return new Uint8Array(f.buffer,f.byteOffset,f.byteLength)}function A(f,p,g){var h=t.exports.sbrk,I=h(p.length*4),E=h(g*4),b=new Uint8Array(t.exports.memory.buffer),C=r(p);b.set(C,I);var M=f(E,I,p.length,g);b=new Uint8Array(t.exports.memory.buffer);var v=new Uint32Array(g);new Uint8Array(v.buffer).set(b.subarray(E,E+g*4)),C.set(b.subarray(I,I+p.length*4)),h(I-h(0));for(var w=0;w<p.length;++w)p[w]=v[p[w]];return[v,M]}function o(f){for(var p=0,g=0;g<f.length;++g){var h=f[g];p=p<h?h:p}return p}function c(f,p,g,h,I,E,b,C,M){var v=t.exports.sbrk,w=v(4),B=v(g*4),x=v(I*E),D=v(g*4),T=new Uint8Array(t.exports.memory.buffer);T.set(r(h),x),T.set(r(p),D);var P=f(B,D,g,x,I,E,b,C,M,w);T=new Uint8Array(t.exports.memory.buffer);var O=new Uint32Array(P);r(O).set(T.subarray(B,B+P*4));var G=new Float32Array(1);return r(G).set(T.subarray(w,w+4)),v(w-v(0)),[O,G[0]]}function l(f,p,g,h,I,E,b,C,M,v,w,B,x){var D=t.exports.sbrk,T=D(4),P=D(g*4),O=D(I*E),G=D(I*C),k=D(M.length*4),J=D(g*4),H=v?D(I):0,X=new Uint8Array(t.exports.memory.buffer);X.set(r(h),O),X.set(r(b),G),X.set(r(M),k),X.set(r(p),J),v&&X.set(r(v),H);var ne=f(P,J,g,O,I,E,G,C,k,M.length,H,w,B,x,T);X=new Uint8Array(t.exports.memory.buffer);var he=new Uint32Array(ne);r(he).set(X.subarray(P,P+ne*4));var ue=new Float32Array(1);return r(ue).set(X.subarray(T,T+4)),D(T-D(0)),[he,ue[0]]}function d(f,p,g,h){var I=t.exports.sbrk,E=I(g*h),b=new Uint8Array(t.exports.memory.buffer);b.set(r(p),E);var C=f(E,g,h);return I(E-I(0)),C}function m(f,p,g,h,I,E,b,C){var M=t.exports.sbrk,v=M(C*4),w=M(g*h),B=M(g*E),x=new Uint8Array(t.exports.memory.buffer);x.set(r(p),w),I&&x.set(r(I),B);var D=f(v,w,g,h,B,E,b,C);x=new Uint8Array(t.exports.memory.buffer);var T=new Uint32Array(D);return r(T).set(x.subarray(v,v+D*4)),M(v-M(0)),T}var u={LockBorder:1,Sparse:2,ErrorAbsolute:4,Prune:8,_InternalDebug:1<<30};return{ready:i,supported:!0,useExperimentalFeatures:!1,compactMesh:function(f){s(f instanceof Uint32Array||f instanceof Int32Array||f instanceof Uint16Array||f instanceof Int16Array),s(f.length%3==0);var p=f.BYTES_PER_ELEMENT==4?f:new Uint32Array(f);return A(t.exports.meshopt_optimizeVertexFetchRemap,p,o(f)+1)},simplify:function(f,p,g,h,I,E){s(f instanceof Uint32Array||f instanceof Int32Array||f instanceof Uint16Array||f instanceof Int16Array),s(f.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(h>=0&&h<=f.length),s(h%3==0),s(I>=0);for(var b=0,C=0;C<(E?E.length:0);++C)s(E[C]in u),s(this.useExperimentalFeatures||E[C]!="Prune"),b|=u[E[C]];var M=f.BYTES_PER_ELEMENT==4?f:new Uint32Array(f),v=c(t.exports.meshopt_simplify,M,f.length,p,p.length/g,g*4,h,I,b);return v[0]=f instanceof Uint32Array?v[0]:new f.constructor(v[0]),v},simplifyWithAttributes:function(f,p,g,h,I,E,b,C,M,v){s(this.useExperimentalFeatures),s(f instanceof Uint32Array||f instanceof Int32Array||f instanceof Uint16Array||f instanceof Int16Array),s(f.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(h instanceof Float32Array),s(h.length%I==0),s(I>=0),s(b==null||b instanceof Uint8Array),s(b==null||b.length==p.length/g),s(C>=0&&C<=f.length),s(C%3==0),s(M>=0),s(Array.isArray(E)),s(I>=E.length),s(E.length<=32);for(var w=0;w<E.length;++w)s(E[w]>=0);for(var B=0,w=0;w<(v?v.length:0);++w)s(v[w]in u),B|=u[v[w]];var x=f.BYTES_PER_ELEMENT==4?f:new Uint32Array(f),D=l(t.exports.meshopt_simplifyWithAttributes,x,f.length,p,p.length/g,g*4,h,I*4,new Float32Array(E),b?new Uint8Array(b):null,C,M,B);return D[0]=f instanceof Uint32Array?D[0]:new f.constructor(D[0]),D},getScale:function(f,p){return s(f instanceof Float32Array),s(f.length%p==0),s(p>=3),d(t.exports.meshopt_simplifyScale,f,f.length/p,p*4)},simplifyPoints:function(f,p,g,h,I,E){return s(this.useExperimentalFeatures),s(f instanceof Float32Array),s(f.length%p==0),s(p>=3),s(g>=0&&g<=f.length/p),h?(s(h instanceof Float32Array),s(h.length%I==0),s(I>=3),s(f.length/p==h.length/I),m(t.exports.meshopt_simplifyPoints,f,f.length/p,p*4,h,I*4,E,g)):m(t.exports.meshopt_simplifyPoints,f,f.length/p,p*4,void 0,0,0,g)}}})();var yE=(function(){var n="b9H79Tebbbefx9Geueu9Geub9Gbb9Giuuueu9Gkuuuuuuuuuu99eu9Gvuuuuueu9Gkuuuuuuuuu9999eu9Gruuuuuuub9Gkuuuuuuuuuuueu9Gouuuuuub9Giuuub9GluuuubiOHdilvorwDqrkbiibeilve9Weiiviebeoweuec:q:Odkr:Yewo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9I919P29K9nW79O2Wt79c9V919U9KbeX9TW79O9V9Wt9F9I919P29K9nW79O2Wt7bd39TW79O9V9Wt9F9J9V9T9W91tWJ2917tWV9c9V919U9K7br39TW79O9V9Wt9F9J9V9T9W91tW9nW79O2Wt9c9V919U9K7bDL9TW79O9V9Wt9F9V9Wt9P9T9P96W9nW79O2Wtbql79IV9RbkDwebcekdsPq;L9kHdbkIbabaec9:fgefcufae9Ugeabci9Uadfcufad9Ugbaeab0Ek:oAlPue99eux998Jjjjjbc:We9Rgk8Kjjjjbakc;mbfcbc;Kbz:njjjb8AakcuaocdtgxaocFFFFi0Egmcbyd:e1jjbHjjjjbbgPBd9makceBd:SeakaPBdnakamcbyd:e1jjbHjjjjbbgsBd9qakcdBd:SeakasBd9eakcualcdtalcFFFFi0Ecbyd:e1jjbHjjjjbbgzBd9uakazBd9iakciBd:SeaPcbaxz:njjjbhHalci9UhOdnalTmbaihPalhAinaHaPydbcdtfgCaCydbcefBdbaPclfhPaAcufgAmbkkdnaoTmbcbhPashAaHhCaohXinaAaPBdbaAclfhAaCydbaPfhPaCclfhCaXcufgXmbkkdnalci6mbcbhPaihAinaAcwfydbhCaAclfydbhXasaAydbcdtfgQaQydbgQcefBdbazaQcdtfaPBdbasaXcdtfgXaXydbgXcefBdbazaXcdtfaPBdbasaCcdtfgCaCydbgCcefBdbazaCcdtfaPBdbaAcxfhAaOaPcefgP9hmbkkdnaoTmbaHhAashPaohCinaPaPydbaAydb9RBdbaAclfhAaPclfhPaCcufgCmbkkakamcbyd:e1jjbHjjjjbbgPBd9yakclBd:SeaPaHaxz:mjjjbhmakaOcbyd:e1jjbHjjjjbbgPBd9CakcvBd:SeaPcbaOz:njjjbhLakcuaOcK2alcjjjjd0Ecbyd:e1jjbHjjjjbbgKBd9GakcoBd:SeJbbbbhYdnalci6g8Ambarcd4hxaihAaKhPaOhrJbbbbhEinavaAclfydbax2cdtfgCIdlh3avaAydbax2cdtfgXIdlhYavaAcwfydbax2cdtfgQIdlh5aCIdwh8EaXIdwh8FaQIdwhaaPaCIdbghaXIdbggMaQIdbg8JMJbbnn:vUdbaPclfaXIdlaCIdlMaQIdlMJbbnn:vUdbaQIdwh8KaCIdwh8LaXIdwh8MaPcxfa3aY:tg3aaa8F:tgaNa5aY:tg5a8Ea8F:tg8EN:tgYJbbbbJbbjZahag:tgha5Na8Jag:tgga3N:tg8Fa8FNaYaYNa8EagNaaahN:tgYaYNMM:rgg:vagJbbbb9BEg3NUdbaPczfaYa3NUdbaPcCfa8Fa3NUdbaPcwfa8Ka8Ma8LMMJbbnn:vUdbaEagMhEaAcxfhAaPcKfhParcufgrmbkaEaO:Z:vJbbbZNhYkakcuaOcdtalcFFFF970Ecbyd:e1jjbHjjjjbbgCBd9KakcrBd:SeaYaD:ZN:rhYdna8AmbcbhPaChAinaAaPBdbaAclfhAaOaPcefgP9hmbkkaYJbbbZNh8MakcuaOcltalcFFFFd0Ecbyd:e1jjbHjjjjbbg8ABd9OakcwBd:Secba8AaKaCaOz:djjjb8Aakaocbyd:e1jjbHjjjjbbgPBd2aPcFeaoz:njjjbhrakc8Wfcwf9cb83ibak9cb83i8WcbhPJbbbbhEJbbbbh5Jbbbbh8EJbbbbhYJbbbbh8FJbbbbhgcbhlinJbbbbh3dnaPTmbJbbjZaP:Z:vh3kaka8Ea3NgaUdaaka5a3NghUd3akaEa3Ng8JUdKJbbbbh3dnagagNaYaYNa8Fa8FNMMg8KJbbbb9BmbJbbjZa8K:r:vh3kakaga3NUd8Saka8Fa3NUdyakaYa3NUd8Kdndndnakyd8WgQakydUgAakcKfaeaiakc;abfaKamara8Maqz:ejjjbgCcuSmbdnaPaD9pmbaAaraiaCcx2fgXydbfRbbcFeSfaraXclfydbfRbbcFeSfaraXcwfydbfRbbcFeSfaw9nmdkaQaAcbaeaiakc;abfaKamara8MJbbbbz:ejjjbgCcu9hmekakaaUdCakahUdzaka8JUdxakcuBdwakcFFF;7rBdla8AcbaKaLakcxfakcwfakclfz:fjjjbakydwgCcuSmekdnakc8WfaiaCcx2fgOydbgPaOclfydbgAaOcwfydbgXarabaeadalawaDz:gjjjbTmbalcefhlJbbbbhEJbbbbh5Jbbbbh8EJbbbbhYJbbbbh8FJbbbbhgkamaPcdtfgPaPydbcufBdbamaAcdtfgPaPydbcufBdbamaXcdtfgPaPydbcufBdbcbhXinazasaOaXcdtfydbcdtgAfydbcdtfgxhPaHaAfgvydbgQhAdnaQTmbdninaPydbaCSmeaPclfhPaAcufgATmdxbkkaPaxaQcdtfc98fydbBdbavavydbcufBdbkaXcefgXci9hmbkaKaCcK2fgPIdbh3aPIdlhaaPIdwhhaPIdxh8JaPIdzh8KaPIdCh8LaLaCfce86bbaga8LMhga8Fa8KMh8FaYa8JMhYa8EahMh8Ea5aaMh5aEa3MhEakyd88hPxekkdnaPTmbdnakyd80gAaPci2fgCciGTmbadaCfcbaPaAcu7fciGcefz:njjjb8AkabalcltfgPak8Pi8W83dbaPcwfakc8Wfcwf8Pib83dbalcefhlkcahPdninaPc98Smeakc;mbfaPfydbcbydj1jjbH:bjjjbbaPc98fhPxbkkakc:Wef8Kjjjjbalk;3vivuv99lu8Jjjjjbca9Rgv8Kjjjjbdndnalcw0mbaiydbhoaeabcitfgralcdtcufBdlaraoBdbdnalcd6mbaiclfhoalcufhwarcxfhrinaoydbhDarcuBdbarc98faDBdbarcwfhraoclfhoawcufgwmbkkalabfhrxekcbhDavczfcwfcbBdbav9cb83izavcwfcbBdbav9cb83ibJbbjZhqJbbjZhkinadaiaDcdtfydbcK2fhwcbhrinavczfarfgoawarfIdbgxaoIdbgm:tgPakNamMgmUdbavarfgoaPaxam:tNaoIdbMUdbarclfgrcx9hmbkJbbjZaqJbbjZMgq:vhkaDcefgDal9hmbkcbhoadcbcecdavIdlgxavIdwgm9GEgravIdbgPam9GEaraPax9GEgscdtgrfhzavczfarfIdbhxaihralhwinaiaocdtfgDydbhHaDarydbgOBdbaraHBdbarclfhraoazaOcK2fIdbax9Dfhoawcufgwmbkaeabcitfhrdndnaocv6mbaoalc98f6mekaraiydbBdbaralcdtcufBdlaiclfhoalcufhwarcxfhrinaoydbhDarcuBdbarc98faDBdbarcwfhraoclfhoawcufgwmbkalabfhrxekaraxUdbaeabcitfgrarydlc98GasVBdlabcefaeadaiaoz:djjjbhwararydlciGawabcu7fcdtVBdlawaeadaiaocdtfalao9Rz:djjjbhrkavcaf8Kjjjjbark;Bloeue99vue99Due99dndnaembcuhkxekJbbjZaq:thxaiabcdtfhmavydbhPavydlhsavydwhzcbhHJFFuuhOcvhbcuhkindnaPamaHcdtfydbcdtgvfydbgATmbazasavfydbcdtfhiindndnawalaiydbgCcx2fgvclfydbgXfRbbcFeSawavydbgQfRbbcFeSfawavcwfydbgLfRbbcFeSfgKmbcbhvxekcehvaraQcdtfydbgYceSmbcehvaraXcdtfydbg8AceSmbcehvaraLcdtfydbgEceSmbdna8AcdSaYcdSfaEcdSfcd6mbaKcefhvxekaKcdfhvkdnavab9kmbdndnadTmbaoaCcK2fgQIdwadIdw:tg3a3NaQIdbadIdb:tg3a3NaQIdladIdl:tg3a3NMM:raD:vaxNJbbjZMJ9VO:d86JbbjZaQIdCadIdCNaQIdxadIdxNaQIdzadIdzNMMaqN:tg3a3J9VO:d869DENh3xekaraQcdtfydbaraXcdtfydbfaraLcdtfydbfc99f:Zh3kaCakavab6a3aO9DVgQEhkavabaQEhba3aOaQEhOkaiclfhiaAcufgAmbkkaHcefgHae9hmbkkakk;bddlue99dndndnabaecitfgrydlgwciGgDci9hmbarclfhqxekinabcbawcd4gwalaDcdtfIdbabaecitfIdb:tgkJbbbb9FEgDaecefgefadaialavaoz:fjjjbak:laoIdb9FTmdabaDaw7aefgecitfgrydlgwciGgDci9hmbkarclfhqkabaecitfhecuhbindnaiaeydbgDfRbbmbadaDcK2fgrIdwalIdw:tgkakNarIdbalIdb:tgkakNarIdlalIdl:tgkakNMM:rgkaoIdb9DTmbaoakUdbavaDBdbaqydbhwkaecwfheabcefgbawcd46mbkkk;yleoudnaladfgkRbbcFeSalaefgxRbbgmcFeSfabydwgPfalaifgsRbbcFeSfaD0abydxaq9pVgzce9hmbavawcltfgmab8Pdb83dbamcwfabcwfgm8Pdb83dbdndnamydbmbcbhqxekcbhDaohminalamabydbcdtfydbfcFe86bbamclfhmaDcefgDabydwgq6mbkkdnabydxglci2gDabydlgmfgPciGTmbaraPfcbalamcu7fciGcefz:njjjb8Aabydxci2hDabydlhmabydwhqkab9cb83dwababydbaqfBdbabaDcifc98GamfBdlaxRbbhmcbhPkdnamcFeGcFe9hmbaxaP86bbababydwgmcefBdwaoabydbcdtfamcdtfaeBdbkdnakRbbcFe9hmbakabydw86bbababydwgmcefBdwaoabydbcdtfamcdtfadBdbkdnasRbbcFe9hmbasabydw86bbababydwgmcefBdwaoabydbcdtfamcdtfaiBdbkarabydlfabydxci2faxRbb86bbarabydlfabydxci2fcefakRbb86bbarabydlfabydxci2fcdfasRbb86bbababydxcefBdxazk;Ckovud99euv99eul998Jjjjjbc:G;ae9Rgo8KjjjjbdndnadTmbavcd4hrcbhwcbhDindnaiaeclfydbar2cdtfgvIdbaiaeydbar2cdtfgqIdbgk:tgxaiaecwfydbar2cdtfgmIdlaqIdlgP:tgsNamIdbak:tgzavIdlaP:tgPN:tgkakNaPamIdwaqIdwgH:tgONasavIdwaH:tgHN:tgPaPNaHazNaOaxN:tgxaxNMM:rgsJbbbb9Bmbaoc:G:qefawcx2fgAakas:vUdwaAaxas:vUdlaAaPas:vUdbaocafawc8K2fgAaq8Pdb83dbaAav8Pdb83dxaAam8Pdb83dKaAcwfaqcwfydbBdbaAcCfavcwfydbBdbaAcafamcwfydbBdbawcefhwkaecxfheaDcifgDad6mbkab9cb83dbabcyf9cb83dbabcaf9cb83dbabcKf9cb83dbabczf9cb83dbabcwf9cb83dbawTmeao9cb83iKao9cb83izaoczfaocafawci2z1jjjbaoIdKhCaoIdChXaoIdzhQao9cb83iwao9cb83ibaoaoc:G:qefawz1jjjbJbbjZhkaoIdwgPJbbbbJbbjZaPaPNaoIdbgPaPNaoIdlgsasNMM:rgx:vaxJbbbb9BEgzNhxasazNhsaPazNhzaoc:G:qefheawhvinaecwfIdbaxNaeIdbazNasaeclfIdbNMMgPakaPak9DEhkaecxfheavcufgvmbkabaCUdwabaXUdlabaQUdbabaoId3UdxdndnakJ;n;m;m899FmbJbbbbhPaoc:G:qefheaocafhvinaCavcwfIdb:taecwfIdbgHNaQavIdb:taeIdbgONaXavclfIdb:taeclfIdbgLNMMaxaHNazaONasaLNMM:vgHaPaHaP9EEhPavc8KfhvaecxfheawcufgwmbkabazUd3abc8KfaxUdbabcafasUdbabcKfaCaxaPN:tUdbabcCfaXasaPN:tUdbabaQazaPN:tUdzabJbbjZakakN:t:rgkUdydndnaxJbbj:;axJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;axJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohexekcjjjj94hekabc8Ufae86bbdndnasJbbj:;asJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;asJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkabcRfav86bbdndnazJbbj:;azJbbj:;9GEgPJbbjZaPJbbjZ9FEJbb;:9cNJbbbZJbbb:;azJbbbb9GEMgP:lJbbb9p9DTmbaP:Ohqxekcjjjj94hqkabaq86b8SdndnaecKtcK91:YJbb;:9c:vax:t:lavcKtcK91:YJbb;:9c:vas:t:laqcKtcK91:YJbb;:9c:vaz:t:lakMMMJbb;:9cNJbbjZMgk:lJbbb9p9DTmbak:Ohexekcjjjj94hekaecFbaecFb9iEhexekabcjjj;8iBdycFbhekabae86b8Vxekab9cb83dbabcyf9cb83dbabcaf9cb83dbabcKf9cb83dbabczf9cb83dbabcwf9cb83dbkaoc:G;aef8Kjjjjbk:mvdouq99cbhi8Jjjjjbca9RglczfcwfcbBdbal9cb83izalcwfcbBdbal9cb83ibdnadTmbcbhvinaeaifhocbhrinalczfarfgwavawydbgwaoarfIdbgDaearawcx2ffIdb9DEBdbalarfgwavawydbgwaDaearawcx2ffIdb9EEBdbarclfgrcx9hmbkaicxfhiavcefgvad9hmbkkJbbbbhDcbhrcbhicbhvinaealarfydbcx2fgwIdwaealczfarfydbcx2fgoIdw:tgqaqNawIdbaoIdb:tgqaqNawIdlaoIdl:tgqaqNMMgqaDaqaD9EgwEhDavaiawEhiarclfhravcefgvci9hmbkaealczfaicdtgvfydbcx2fgrIdwaealavfydbcx2fglIdwMJbbbZNhqarIdlalIdlMJbbbZNhkarIdbalIdbMJbbbZNhxaD:rJbbbZNhDdnadTmbindnaecwfIdbgmaq:tgPaPNaeIdbgsax:tgPaPNaeclfIdbgzak:tgPaPNMMgPaDaDN9ETmbaqaDaP:rgH:vJbbbZNJbbbZMgPNamJbbjZaP:tgONMhqakaPNazaONMhkaxaPNasaONMhxaDaHMJbbbZNhDkaecxfheadcufgdmbkkabaDUdxabaqUdwabakUdlabaxUdbkjeeiu8Jjjjjbcj8W9Rgr8Kjjjjbaici2hwdnaiTmbawceawce0EhDarhiinaiaeadRbbcdtfydbBdbadcefhdaiclfhiaDcufgDmbkkabarawaladaoz:hjjjbarcj8Wf8Kjjjjbk:Ylequ8Jjjjjbcjx9Rgl8Kjjjjbcbhvalcjqfcbaiz:njjjb8AdndnadTmbcjehoaehrincuhwarhDcuhqavhkdninawakaoalcjqfaDcefRbbfRbb9RcFeGci6aoalcjqfaDRbbfRbb9RcFeGci6faoalcjqfaDcdfRbbfRbb9RcFeGci6fgxaq9mgmEhwdnammbaxce0mdkaxaqaxaq9kEhqaDcifhDadakcefgk9hmbkkaeawci2fgDcdfRbbhqaDcefRbbhxaDRbbhkaeavci2fgDcifaDawav9Rci2z:qjjjb8Aakalcjqffaocefgo86bbaxalcjqffao86bbaDcdfaq86bbaDcefax86bbaDak86bbaqalcjqffao86bbarcifhravcefgvad9hmbkalcFeaiz:njjjbhoadci2gDceaDce0EhqcbhxindnaoaeRbbgkfgwRbbgDcFe9hmbawax86bbaocjdfaxcdtfabakcdtfydbBdbaxhDaxcefhxkaeaD86bbaecefheaqcufgqmbkaxcdthDxekcbhDkabalcjdfaDz:mjjjb8Aalcjxf8Kjjjjbk9teiucbcbyd11jjbgeabcifc98GfgbBd11jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd11jjbgeabcrfc94GfgbBd11jjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik9:eiuZbhedndncbyd11jjbgdaecztgi9nmbcuheadai9RcFFifcz4nbcuSmekadhekcbabae9Rcifc98Gcbyd11jjbfgdBd11jjbdnadZbcztge9nmbadae9RcFFifcz4nb8Akk:;Deludndndnadch9pmbabaeSmdaeabadfgi9Rcbadcet9R0mekabaead;8qbbxekaeab7ciGhldndndnabae9pmbdnalTmbadhvabhixikdnabciGmbadhvabhixdkadTmiabaeRbb86bbadcufhvdnabcefgiciGmbaecefhexdkavTmiabaeRbe86beadc9:fhvdnabcdfgiciGmbaecdfhexdkavTmiabaeRbd86bdadc99fhvdnabcifgiciGmbaecifhexdkavTmiabaeRbi86biabclfhiaeclfheadc98fhvxekdnalmbdnaiciGTmbadTmlabadcufgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc9:fgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc99fgifglaeaifRbb86bbdnalciGmbaihdxekaiTmlabadc98fgdfaeadfRbb86bbkadcl6mbdnadc98fgocd4cefciGgiTmbaec98fhlabc98fhvinavadfaladfydbBdbadc98fhdaicufgimbkkaocx6mbaec9Wfhvabc9WfhoinaoadfgicxfavadfglcxfydbBdbaicwfalcwfydbBdbaiclfalclfydbBdbaialydbBdbadc9Wfgdci0mbkkadTmdadhidnadciGglTmbaecufhvabcufhoadhiinaoaifavaifRbb86bbaicufhialcufglmbkkadcl6mdaec98fhlabc98fhvinavaifgecifalaifgdcifRbb86bbaecdfadcdfRbb86bbaecefadcefRbb86bbaeadRbb86bbaic98fgimbxikkavcl6mbdnavc98fglcd4cefcrGgdTmbavadcdt9RhvinaiaeydbBdbaeclfheaiclfhiadcufgdmbkkalc36mbinaiaeydbBdbaiaeydlBdlaiaeydwBdwaiaeydxBdxaiaeydzBdzaiaeydCBdCaiaeydKBdKaiaeyd3Bd3aecafheaicafhiavc9Gfgvci0mbkkavTmbdndnavcrGgdmbavhlxekavc94GhlinaiaeRbb86bbaicefhiaecefheadcufgdmbkkavcw6mbinaiaeRbb86bbaiaeRbe86beaiaeRbd86bdaiaeRbi86biaiaeRbl86blaiaeRbv86bvaiaeRbo86boaiaeRbr86braicwfhiaecwfhealc94fglmbkkabkkAebcjwkxebbbdbbbzNbb",e=new Uint8Array([32,0,65,2,1,106,34,33,3,128,11,4,13,64,6,253,10,7,15,116,127,5,8,12,40,16,19,54,20,9,27,255,113,17,42,67,24,23,146,148,18,14,22,45,70,69,56,114,101,21,25,63,75,136,108,28,118,29,73,115]);if(typeof WebAssembly!="object")return{supported:!1};var t,i=WebAssembly.instantiate(a(n),{}).then(function(f){t=f.instance,t.exports.__wasm_call_ctors()});function a(f){for(var p=new Uint8Array(f.length),g=0;g<f.length;++g){var h=f.charCodeAt(g);p[g]=h>96?h-97:h>64?h-39:h+4}for(var I=0,g=0;g<f.length;++g)p[I++]=p[g]<60?e[p[g]]:(p[g]-60)*64+p[++g];return p.buffer.slice(0,I)}function s(f){if(!f)throw new Error("Assertion failed")}function r(f){return new Uint8Array(f.buffer,f.byteOffset,f.byteLength)}var A=48,o=16;function c(f,p){var g=f.meshlets[p*4+0],h=f.meshlets[p*4+1],I=f.meshlets[p*4+2],E=f.meshlets[p*4+3];return{vertices:f.vertices.subarray(g,g+I),triangles:f.triangles.subarray(h,h+E*3)}}function l(f,p,g,h,I,E,b){var C=t.exports.sbrk,M=t.exports.meshopt_buildMeshletsBound(f.length,I,E),v=C(M*o),w=C(M*I*4),B=C(M*E*3),x=C(f.byteLength),D=C(p.byteLength),T=new Uint8Array(t.exports.memory.buffer);T.set(r(f),x),T.set(r(p),D);var P=t.exports.meshopt_buildMeshlets(v,w,B,x,f.length,D,g,h,I,E,b);T=new Uint8Array(t.exports.memory.buffer);for(var O=T.subarray(v,v+P*o),G=new Uint32Array(O.buffer,O.byteOffset,O.byteLength/4).slice(),k=0;k<P;++k){var J=G[k*4+0],H=G[k*4+1],g=G[k*4+2],X=G[k*4+3];t.exports.meshopt_optimizeMeshlet(w+J*4,B+H,X,g)}var ne=G[(P-1)*4+0],he=G[(P-1)*4+1],ue=G[(P-1)*4+2],Ne=G[(P-1)*4+3],Se=ne+ue,fe=he+(Ne*3+3&-4),q={meshlets:G,vertices:new Uint32Array(T.buffer,w,Se).slice(),triangles:new Uint8Array(T.buffer,B,fe*3).slice(),meshletCount:P};return C(v-C(0)),q}function d(f){var p=new Float32Array(t.exports.memory.buffer,f,A/4);return{centerX:p[0],centerY:p[1],centerZ:p[2],radius:p[3],coneApexX:p[4],coneApexY:p[5],coneApexZ:p[6],coneAxisX:p[7],coneAxisY:p[8],coneAxisZ:p[9],coneCutoff:p[10]}}function m(f,p,g,h){var I=t.exports.sbrk,E=[],b=I(p.byteLength),C=I(f.vertices.byteLength),M=I(f.triangles.byteLength),v=I(A),w=new Uint8Array(t.exports.memory.buffer);w.set(r(p),b),w.set(r(f.vertices),C),w.set(r(f.triangles),M);for(var B=0;B<f.meshletCount;++B){var x=f.meshlets[B*4+0],D=f.meshlets[B*4+0+1],T=f.meshlets[B*4+0+3];t.exports.meshopt_computeMeshletBounds(v,C+x*4,M+D,T,b,g,h),E.push(d(v))}return I(b-I(0)),E}function u(f,p,g,h){var I=t.exports.sbrk,E=I(A),b=I(f.byteLength),C=I(p.byteLength),M=new Uint8Array(t.exports.memory.buffer);M.set(r(f),b),M.set(r(p),C),t.exports.meshopt_computeClusterBounds(E,b,f.length,C,g,h);var v=d(E);return I(E-I(0)),v}return{ready:i,supported:!0,buildMeshlets:function(f,p,g,h,I,E){s(f.length%3==0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),s(h<=255||h>0),s(I<=512),s(I%4==0),E=E||0;var b=f.BYTES_PER_ELEMENT==4?f:new Uint32Array(f);return l(b,p,p.length/g,g*4,h,I,E)},computeClusterBounds:function(f,p,g){s(f.length%3==0),s(f.length/3<=512),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3);var h=f.BYTES_PER_ELEMENT==4?f:new Uint32Array(f);return u(h,p,p.length/g,g*4)},computeMeshletBounds:function(f,p,g){return s(f.meshletCount!=0),s(p instanceof Float32Array),s(p.length%g==0),s(g>=3),m(f,p,p.length/g,g*4)},extractMeshlet:function(f,p){return s(p>=0&&p<f.meshletCount),c(f,p)}}})();await ao.ready;var lr=4096;function bp(n,e,t){let i=new Uint32Array(4097),a=new Uint32Array(4097),s=0,r=0;for(let o=0;o<n.length;o++){let c=n[o];c&&(e[o]&&(i[c]++,s++),t[o]&&(a[c]++,r++))}if(s<100||r<100)return;let A=0;for(let o=1;o<i.length;o++)A+=Math.min(i[o]/s,a[o]/r);if(!(A>.6))return Float32Array.from(n,o=>{let c=i[o]/s,l=a[o]/r;return(c-l)/(c+l+.001)})}function Ep(n,e,t,i){let a=new Map,s=[],r=new F;for(let A of n){let o=new Lt(A);if(o.origin.y-e<.15)continue;let c=new Uint8Array(A.depth.length),l=new Uint8Array(A.depth.length),d=0;for(let u=0;u<A.depth.length;u++){let f=A.depth[u];if(!(f>=.3&&f<1.5))continue;o.point(u%A.width,Math.floor(u/A.width),f,r);let p=r.y-e;Math.abs(p)<i&&d++,Math.abs(p)<t?l[u]=1:p>t&&(c[u]=1)}if(d<A.depth.length*.15)continue;let m=A.colors?bp(A.colors,c,l):void 0;s.push({view:o,raised:c,confidence:m});for(let u=0;u<A.depth.length;u+=3){if(!c[u])continue;o.point(u%A.width,Math.floor(u/A.width),A.depth[u],r);let f=r.y-e;if(f<2*t||f>.4)continue;let p=Math.round(r.x/.05),g=Math.round(r.z/.05),h=p+lr*g,I=a.get(h);I||a.set(h,I={x:p,z:g,views:new Set,heights:[]}),I.views.add(o),I.heights.push(f)}}return{bins:a,masks:s}}function Cp(n,e){let t=[];for(let[i,a]of n)(a.views.size<e||a.heights.length<e*4)&&n.delete(i);for(let[i,a]of n){n.delete(i);let s=[a];for(let{x:r,z:A}of s)for(let o of[1,-1,lr,-lr]){let c=r+lr*A+o,l=n.get(c);l&&(s.push(l),n.delete(c))}s.length>=2&&t.push(s)}return t.sort((i,a)=>Math.max(...a.map(s=>s.views.size))-Math.max(...i.map(s=>s.views.size)))}function so(n,e,t,i){let a=new Int32Array(n.length),s=new Int32Array(n.length),r=[-1,1,-e,e,-e*t,e*t],A=0,o=0;for(let u=0;u<n.length;u++){if(n[u]>=0||a[u])continue;let f=1;s[0]=u,a[u]=u+1;for(let p=0;p<f;p++){let g=s[p];for(let h of r){if(h===-e&&Math.floor(g/e)%t===0)continue;let I=g+h;n[I]<0&&!a[I]&&(a[I]=u+1,s[f++]=I)}}f>o&&(o=f,A=u+1)}if(o<100)return!1;let c=0,l=0,d=0,m=0;for(let u=0;u<n.length;u++){if(a[u]!==A){n[u]<0&&(n[u]=.7),a[u]=0,Math.floor(u/e)%t===0&&(a[u]=-1,s[m++]=u);continue}let f=u%e,p=Math.floor(u/e)%t,g=Math.floor(u/(e*t));p||c++,(f===1||g===1||f===e-2||g===i-2||p===t-2)&&d++,l=Math.max(l,p)}if(c<4||l<5||d>=o*.01)return!1;for(let u=0;u<m;u++)for(let f of r){let p=s[u]+f;a[p]===0&&(a[p]=-1,s[m++]=p)}for(let u=0;u<n.length;u++)a[u]===0&&(n[u]=-.7);return!0}function ro(n,e,t,i){let a=[1,e,e*t];for(let s=0;s<8;s++){let r=!1;for(let A=0;A<i-1;A++)for(let o=0;o<t-1;o++)for(let c=0;c<e-1;c++){let l=c+e*(o+t*A);for(let d=0;d<3;d++){let m=l+a[d],u=l+a[(d+1)%3],f=m+u-l;if(n[l]<0!=n[f]<0||n[m]<0!=n[u]<0||n[m]<0==n[l]<0)continue;let p=n[l]<0?n[l]>n[f]?l:f:n[m]>n[u]?m:u;n[p]=-n[p],r=!0}}if(!r)return!0}return!1}function yp(n,e,t,i,a,s,r){let A=n.map(Se=>Se.x*.05),o=n.map(Se=>Se.z*.05),c=Math.min(...A),l=Math.max(...A),d=Math.min(...o),m=Math.max(...o),u=l-c+.05,f=m-d+.05;if(Math.max(u,f)>.7)return;let p=n.flatMap(Se=>Se.heights).sort((Se,fe)=>Se-fe),g=p[Math.floor(.95*p.length)],h=Math.cbrt((u+.07)*(f+.07)*(g*1.6+.04)/45e4),I=Math.min(i,Math.max(.005,h,Math.max(u,f,g)/72)),E=Math.floor((c-.06)/I),b=t/I,C=Math.floor((d-.06)/I),M=Math.ceil((l+.06)/I)-E,v=Math.ceil((g*1.6+.04)/I),w=Math.ceil((m+.06)/I)-C;if(M*v*w>5e5)return;let B=(c+l)/2,x=(d+m)/2,D=new Set;for(let Se of new Set(n.flatMap(fe=>[...fe.views]))){let fe=Se.origin.x-B,q=Se.origin.z-x;Math.hypot(fe,q)>.55*(Se.origin.y-t)&&D.add((Math.round(Math.atan2(fe,q)*4/Math.PI)+8)%8)}if(D.size<4)return;let T=new Float32Array(M*v*w),P=new Uint8Array(T.length),O=e.some(Se=>Se.confidence)?g:Math.min(g,3*a),G=e.length,k=r.space("detail-grid",80),J=r.space("detail-refs",Math.max(1,G)*64*8),H=e.map(({view:Se,raised:fe,confidence:q},K)=>{let oe=Se.f,Me=(me,Ge)=>Ge?r.space("detail-"+me+K,Ge.byteLength):0;return{view:Se,raised:fe,confidence:q,f:oe,depth:Me("depth",oe.depth),raisedPtr:Me("raised",fe),confidencePtr:Me("confidence",q),prediction:Me("prediction",oe.prediction),likelihood:Me("likelihood",oe.likelihood),mask:Me("mask",oe.mask)}}),X=r.space("detail-field",T.length*4),ne=r.space("detail-support",P.length),he=r.buffer;new Float64Array(he,k,10).set([E,b,C,M,v,w,I,g,O,a]);let ue=new Float64Array(he,J,G*64),Ne=(Se,fe)=>{fe&&new Uint8Array(he,Se,fe.byteLength).set(new Uint8Array(fe.buffer,fe.byteOffset,fe.byteLength))};for(let[Se,fe]of H.entries()){let{view:q,f:K}=fe,oe=Se*64;ue.set(q.toCamera.elements,oe),ue.set(K.projection,oe+16),ue.set(K.uv,oe+32);let Me=q.origin.x-B,me=q.origin.z-x,Ge=Math.hypot(Me,me)<.55*(q.origin.y-t)?8:(Math.round(Math.atan2(Me,me)*4/Math.PI)+8)%8;ue.set([K.width,K.height,fe.depth,fe.raisedPtr,fe.confidencePtr,fe.prediction,fe.likelihood,fe.mask,K.gray?.w??0,K.gray?.h??0,K.trust??NaN,Ge],oe+48),Ne(fe.depth,K.depth),Ne(fe.raisedPtr,fe.raised),Ne(fe.confidencePtr,fe.confidence),Ne(fe.prediction,K.prediction),Ne(fe.likelihood,K.likelihood),Ne(fe.mask,K.mask)}if(r.parallel(to,[w,k,J,G,X,ne],w),T.set(new Float32Array(r.buffer,X,T.length)),P.set(new Uint8Array(r.buffer,ne,P.length)),!!Bp(T,M,v,w))return{step:I,x:E,y:b,z:C,w:M,h:v,l:w,field:T,support:P,floor:t,threshold:s}}var RE=(n,e,t,i)=>ro(n,e,t,i)&&so(n,e,t,i);function Bp(n,e,t,i,a=!1){if(a){for(let r=0;r<i;r++)for(let A=0;A<t;A++)for(let o=0;o<e;o++)(!o||o===e-1||!r||r===i-1||A===t-1)&&(n[o+e*(A+t*r)]=.7);return ro(n,e,t,i)&&so(n,e,t,i)}let s=new Float32Array(n.length);for(let[r,A]of[[n,s],[s,n]])for(let o=0;o<i;o++)for(let c=0;c<t;c++)for(let l=0;l<e;l++){let d=l+e*(c+t*o);if(!l||l===e-1||!o||o===i-1||c===t-1){A[d]=.7;continue}let m=r[d-1]+r[d+1]+r[d-e*t]+r[d+e*t]+r[d+e]+r[c?d-e:d];A[d]=(m+2*r[d])/8}return ro(n,e,t,i)&&so(n,e,t,i)}function FE(n,e,t,i=new Kt(!1)){if(!(n.length<10))for(let a of e){if(a.normal[1]!==-1)continue;let s=-a.offset,r=Math.max(.018,Math.min(.032,a.tolerance)),{bins:A,masks:o}=Ep(n,s,r,a.tolerance);if(!(o.length<10))for(let c of[.18,.3]){let l=Cp(new Map(A),Math.max(4,Math.ceil(o.length*c)));for(let d of l.slice(0,3)){let m=yp(d,o,s,t,a.tolerance,r,i);if(m)return m}}}}var xp=-2147483648,dr=new Uint8Array(256);for(let n=0;n<4;n++){let e=1<<n|1<<7-n;dr[e]=dr[255-e]=7-n}function Mp(n,e,t){let i=new Int32Array(e).fill(-1),a=new Int32Array(n.length),s=0;for(let A=0;A<n.length;A++){let o=n[A];i[o]<0&&s++,a[A]=i[o],i[o]=A}if(s-n.length/6!==t||!s)return!1;let r=new Int32Array(e).fill(-1);for(let A=0;A<e;A++){if(i[A]<0)continue;let o=-1,c=0;for(let d=i[A];d>=0;d=a[d]){let m=n[d%3===2?d-2:d+1],u=n[d%3===0?d+2:d-1];if(r[m]>=0||m===u||m===A||u===A)return!1;r[m]=u,o=m,c++}let l=o;do{let d=r[l];if(d<0)return!1;r[l]=-1,l=d}while(--c);if(l!==o)return!1}return!0}function UE(n,e){let{w:t,h:i,l:a,step:s,field:r,support:A}=n,o=[1,t,t*i],c=t*i,l=new Int32Array(r.length),d=new Uint8Array(r.length),m=[],u=[],f=new Float32Array(8);for(let C=0;C<a-1;C++)for(let M=-1;M<i-1;M++)for(let v=0;v<t-1;v++){let w=v+t*(M+i*C),B=0,x=0,D=0,T=0,P=255,O=0;for(let k=0;k<8;k++){let J=k&1,H=k>>1&1,X=k>>2,ne=w+J+H*t+X*c,he=f[k]=M+H<0?.7:r[ne];he<0&&(O|=1<<k,P=Math.min(P,A[ne]));for(let ue=0;ue<3;ue++){if(!(k&1<<ue))continue;let Ne=f[k^1<<ue];if(he<0==Ne<0)continue;let Se=he/(he-Ne);B+=J-(ue===0?Se:0),x+=H-(ue===1?Se:0),D+=X-(ue===2?Se:0),T++}}if(!T)continue;let G=w+t;if(l[G]=m.length,dr[O]){d[G]=dr[O];for(let k of[7-d[G],d[G]]){let J=f[k],H=X=>{let ne=J/(J-f[k^X])/3;return hr(k&X?1-ne:ne)};m.push((n.x+v+H(1))*s,n.floor+(M+H(2))*s,(n.z+C+H(4))*s,P)}}else m.push((n.x+v+hr(B/T))*s,n.floor+Math.max(0,M+hr(x/T))*s,(n.z+C+hr(D/T))*s,P);for(let k=0;k<3;k++){if((O&1)===(O>>(1<<k)&1))continue;let J=(k+(O&1?1:2))%3,H=(k+(O&1?2:1))%3,X=G-o[J],ne=X-o[H],he=G-o[H];for(let ue of[G,X,ne,G,ne,he]){let Ne=l[ue];if(d[ue]){let Se=(ue===X||ue===ne?1<<J:0)|(ue===he||ue===ne?1<<H:0);(d[ue]&~(1<<k))===Se&&(Ne+=4)}u.push(Ne/4)}if(u.length>3*ph)return}}let p=u.length/3,g=m.length/4-p/2,h=new Uint32Array(u),I=0;if((e??p>8e4)&&p){let C=new Float32Array(m);for(let M=s/16;M>=s/64;M/=2){let[v,w]=ao.simplify(h,C,4,0,M,["ErrorAbsolute","LockBorder"]);if(v.length===h.length)break;if(Mp(v,C.length/4,g)){h=v,I=w;break}}}let E=new Float32Array(3*h.length),b=new Float32Array(2*h.length);for(let C=0;C<h.length;C++){let M=h[C]*4;E[3*C]=m[M],E[3*C+1]=m[M+1],E[3*C+2]=m[M+2],b[2*C]=m[M+3],b[2*C+1]=-1}return{id:xp,positions:E,stats:b,euler:g,sourceTriangles:p,error:I}}var hr=n=>Math.max(.01,Math.min(.99,n)),ph=4e5;function NE(n,e,t){let i=new Set,a=e.positions,s=1/0,r=-1/0,A=(l,d)=>Math.round(l/t)+65536*Math.round(d/t);for(let l=0;l<a.length;l+=3){s=Math.min(s,a[l+1]),r=Math.max(r,a[l+1]);let d=A(a[l],a[l+2]);for(let m=-1;m<=1;m++)for(let u=-1;u<=1;u++)i.add(d+m+65536*u)}let o=[e],c=a.length/9;for(let l of n.values()){if(l.id===e.id)continue;let{positions:d,stats:m}=l,u,f=0;for(let p=0;p<d.length;p+=9){let g=(d[p+1]+d[p+4]+d[p+7])/3;if(g>s+.005&&g<r+2*t&&i.has(A((d[p]+d[p+3]+d[p+6])/3,(d[p+2]+d[p+5]+d[p+8])/3))){if(u??={id:l.id,positions:d.slice(),stats:m.slice()},g-s>2*t)continue;let h=(d[p+3]-d[p])*(d[p+8]-d[p+2])-(d[p+6]-d[p])*(d[p+5]-d[p+2]);if(Math.abs(h)<1e-8)continue}u&&(u.positions.set(d.subarray(p,p+9),f*9),u.stats.set(m.subarray(p/9*6,p/9*6+6),f*6));for(let h=0;h<3;h++){let I=p+h*3;d[I+1]<=s+.001||d[I+1]>s+3*t||!i.has(A(d[I],d[I+2]))||(u??={id:l.id,positions:d.slice(),stats:m.slice()},u.positions[f*9+h*3+1]=s,u.stats[f*6+h*2+1]=-1)}f++}u&&o.push({id:l.id,positions:u.positions.slice(0,f*9),stats:u.stats.slice(0,f*6)}),c+=f}if(!(c>ph)){for(let l of o)l.positions.length?n.set(l.id,l):n.delete(l.id);return{triangles:c}}}var Jt=20,Ti=8,da=8,fr=Ti/Jt,Ao=Ti*Ti*da,ur=(n,e)=>n*16777216+e,mh=(n,e)=>((e&7)*Ti+(n&7))*da,Ih=class{tiles=new Map;get size(){return this.tiles.size}apply({tiles:e,removed:t}){for(let i of t)this.tiles.delete(i);for(let i=0;i<e.length;i+=Ao+2){let a=e[i],s=e[i+1],r=ur(a,s),A=this.tiles.get(r);A||this.tiles.set(r,A={x:a,z:s,data:new Float32Array(Ao)}),A.data.set(e.subarray(i+2,i+2+Ao))}}*near(e,t,i){let a=Math.floor((e+i)/fr),s=Math.floor((t+i)/fr);for(let r=Math.floor((t-i)/fr);r<=s;r++)for(let A=Math.floor((e-i)/fr);A<=a;A++){let o=this.tiles.get(ur(A,r));o&&(yield o)}}height(e,t,i,a,s=1/0){let r=Math.floor(e*Jt),A=Math.floor(t*Jt),o=this.tiles.get(ur(r>>3,A>>3))?.data;if(!o)return;let c=mh(r,A),l=o[c],d=o[c+1];if(d>=i&&d<=a&&(!(l>=i&&l<=a)||(s===1/0?d>l:Math.abs(d-s)<Math.abs(l-s))))return d;if(l>=i&&l<=a)return l}hit(e,t,i){let{origin:a,direction:s}=e;if(s.y===-1&&!i){let f=this.height(a.x,a.z,a.y-t,a.y);return f===void 0?void 0:new F(a.x,f,a.z)}let r=Math.floor(a.x*Jt),A=Math.floor(a.z*Jt),o=Math.sign(s.x),c=Math.sign(s.z),l=1/(Math.abs(s.x)*Jt),d=1/(Math.abs(s.z)*Jt),m=o?((r+(o>0?1:0))/Jt-a.x)/s.x:1/0,u=c?((A+(c>0?1:0))/Jt-a.z)/s.z:1/0;for(let f=0;f<t;){let p=Math.min(m,u,t),g=this.tiles.get(ur(r>>3,A>>3))?.data;if(g){let h=mh(r,A),I=1/0;if(s.y)for(let E=h;E<=h+1;E++){let b=(g[E]-a.y)/s.y;b>=f-.01&&b<=p+.01&&b>=0&&b<t&&b<I&&(I=b)}if(i&&Number.isFinite(g[h+2])){let E=g[h+6],b=g[h+7],C=((g[h+4]-a.x)*E+(g[h+5]-a.z)*b)/(s.x*E+s.z*b),M=a.y+C*s.y;C>=f-.01&&C<=p+.01&&C>=0&&C<t&&M>=g[h+2]&&M<=g[h+3]&&(I=Math.min(I,C))}if(I<1/0)return e.at(I,new F)}f=p,m<=u?(m+=l,r+=o):(u+=d,A+=c)}}visit(e,t,i,a){for(let{x:s,z:r,data:A}of this.near(e.x,e.z,t))for(let o=0;o<A.length;o+=da){if(i){let c=(s*Ti+o/da%Ti+.5)/Jt,l=(r*Ti+Math.floor(o/da/Ti)+.5)/Jt;Number.isFinite(A[o])&&i(c,A[o],l),Number.isFinite(A[o+1])&&i(c,A[o+1],l)}Number.isFinite(A[o+2])&&a(A[o+4],A[o+2],A[o+3],A[o+5])}}};function Sp(n){let e=[],{packets:t}=n,i=0;for(let a=1;a<t.length;a++){let s=t[a-1].entry,r=t[a].entry,A=Math.hypot(...[12,13,14].map(o=>s.pose[o]-r.pose[o]));(r.interrupted||r.time-s.time>1800||A>.45)&&(e.push({start:i,end:a}),i=a)}return e.push({start:i,end:t.length}),e}function bh(n,e,t,i,a,s,r){let{depth:A}=e.f,o=t.filter(M=>M.origin.distanceTo(e.origin)>.12),c=o.map(M=>n.copy(M.f.depth)),l=A.length,d=n.space("vote-x",l*4),m=n.space("vote-y",l*4),u=n.space("vote-z",l*4),f=n.space("vote-depth",l*4),p=n.space("vote-refs",Math.max(1,o.length)*52*4),g=n.space("vote-out",Math.ceil(l/a)*4+16);new Float32Array(n.buffer,f,l).set(A),e.pointsInto(n,f,d,m,u);let h=new Float32Array(n.buffer,p,o.length*52);for(let[M,v]of o.entries())h.set(v.toCamera.elements,M*52),h.set(v.f.projection,M*52+16),h.set(v.f.uv,M*52+32),h[M*52+48]=v.f.width,h[M*52+49]=v.f.height,new Uint32Array(n.buffer,p+4*(M*52+50),1)[0]=c[M];let I=Math.ceil(l/a),E=512,b=Math.ceil(I/E);n.parallel(eo,[b,d,m,u,f,l,p,o.length,a,i,s,g,E],b);let C=new Uint16Array(n.buffer,g,I*2);for(let M=0,v=0;M<I;M++,v+=a)A[v]>=.3&&A[v]<=i&&r(v,C[2*M],C[2*M+1])}function zE(n,e,t,i=new Kt){let a=n.f.depth.slice(),s=0;return bh(i,n,e,t,1,3,(r,A,o)=>{o>=3&&o>2*A&&A<3&&(a[r]=0,s++)}),{depth:a,rejected:s}}function vp(n,e){let t=new Set,i=new Kt,a=new F;for(let s of n){let r=Math.max(1,Math.ceil(s.f.depth.length/1e3)),{depth:A,width:o}=s.f;bh(i,s,n,e,r,0,(c,l,d)=>{l>=2&&l>=d&&(s.point(c%o,Math.floor(c/o),A[c],a),t.add(Math.round(10*a.x)+2048*(Math.round(10*a.y)+2048*Math.round(10*a.z))))})}return t.size}async function VE(n,e,t="auto",i=()=>!0){let a=Sp(n),s={start:0,end:n.length,references:[],section:0};if(t==="all")return s;if(t==="auto"&&a.length===1&&(t="1"),t!=="auto"&&!a[Number(t)-1])throw Error("Unknown replay section");let r=s,A=0;for(let[o,c]of a.entries()){if(t!=="auto"&&Number(t)!==o+1)continue;let l=[],d=1;for(let h=c.start;h<c.end;h++){if(!i(h))continue;l.push(h);let I=n.packets[h].entry;d=Math.max(d,I.width*I.height)}let m=Math.min(32,Math.floor(2**21/d)),u=Math.max(1,Math.ceil(l.length/m)),f=await Promise.all(l.filter((h,I)=>I%u===0).map(h=>n.frame(h))),p={...c,references:f,section:o+1};if(t!=="auto")return p;let g=vp(f.map(h=>new Lt(h)),e);g>A&&(r=p,A=g)}return r}var Ch=(n,e,t)=>1+((n>>4)*256+(e>>4)*16+(t>>4));async function wp(n){let e=await createImageBitmap(n);try{let{width:t,height:i}=e;if(t*i>1024*1024)throw Error("Large reference image");let a=document.createElement("canvas");a.width=t,a.height=i;let s=a.getContext("2d");return s.drawImage(e,0,0),s.getImageData(0,0,t,i)}finally{e.close()}}function _p(n,e){let t=new Lt(n).toViewUV.elements,i=new Uint16Array(n.depth.length);for(let a=0;a<i.length;a++){let s=(a%n.width+.5)/n.width,r=(Math.floor(a/n.width)+.5)/n.height,A=Math.floor((t[0]*s+t[4]*r+t[12])*e.width),o=Math.floor((t[1]*s+t[5]*r+t[13])*e.height);if(A<0||o<0||A>=e.width||o>=e.height)continue;let c=4*(A+o*e.width),l=e.data;i[a]=Ch(l[c],l[c+1],l[c+2])}return i}function KE(n){if(n.length<10)return!1;let e=0,t=0;for(let i of n)for(let a=0;a<i.depth.length;a+=31)i.depth[a]>=.3&&i.depth[a]<.9&&e++,t++;return e>=t*.4}async function JE(n,e,t=()=>!0,i=wp){let a=[];if(!n.images)return a;let s=[];for(let c=e.start;c<e.end;c++)n.packets[c].photo&&t(c)&&s.push(c);let r=32*1024**2,A=Math.min(64,s.length),o=0;for(let c=0;c<A;c++){let l=s[Math.floor((c+.5)*s.length/A)],d=await n.frame(l);if(o+d.depth.length*6>r)break;try{let m=await i(n.packets[l].photo),{width:u,height:f,data:p}=m,g=d.depth.length*6+u*f*3;if(a.length||(A=Math.min(A,Math.floor(r/g))),o+=g,o>r)break;let h=new Uint8Array(u*f),I=new Uint16Array(u*f);for(let E=0;E<h.length;E++)h[E]=p[E*4]+2*p[E*4+1]+p[E*4+2]>>2,I[E]=Ch(p[E*4],p[E*4+1],p[E*4+2]);a.push({...d,id:l,photo:n.packets[l].photo,colors:_p(d,m),gray:{w:u,h:f,data:h,color:I}})}catch{}}return a}var Dp=33,Eh=16,Qp=3;function Tp(n,e,t){if(!(e>=0&&t>=0&&e<n.w-1&&t<n.h-1))return-1;let i=Math.floor(e),a=Math.floor(t),s=e-i,r=t-a,A=i+a*n.w,o=n.data;return(o[A]*(1-s)+o[A+1]*s)*(1-r)+(o[A+n.w]*(1-s)+o[A+n.w+1]*s)*r}function YE(n,e,t,i){let a=t/Eh,s=n.filter(d=>d.gray).map(d=>new Lt(d)),r=[],A=new F,o=new F,c=new F;for(let d=0;d<s.length;d++){let m=s[d],u=m.f,f=s.slice(d+1,d+5).find(C=>{let M=C.origin.distanceTo(m.origin);return M>.08&&M<.32});if(!f||m.origin.y-e<.15)continue;let p=f.f.gray,g=f.f.projection,h=Array.from({length:Dp},()=>({n:0,x:0,y:0,xx:0,xy:0,yy:0})),I=u.gray,E=m.toViewUV.elements;for(let C=0;C<u.depth.length;C+=Qp){let M=u.depth[C];if(!(M>=.3&&M<1.2))continue;let v=C%u.width,w=Math.floor(C/u.width);if(m.point(v,w,M,A),A.y-e<-t||A.y-e>t/3.5)continue;let B=(v+.5)/u.width,x=(w+.5)/u.height,D=Math.floor((E[0]*B+E[4]*x+E[12])*I.w),T=Math.floor((E[1]*B+E[5]*x+E[13])*I.h);if(D<0||T<0||D>=I.w||T>=I.h)continue;let P=I.data[D+T*I.w];c.copy(A).sub(m.origin).divideScalar(A.y-m.origin.y),o.copy(m.origin).addScaledVector(c,e-m.origin.y).applyMatrix4(f.toCamera);let O=f.pixel(o.x,o.y,o.z);if(!(o.z>=-.2||O<0||Math.abs(f.f.depth[O]+o.z)>2*t))for(let G=0;G<h.length;G++){o.copy(m.origin).addScaledVector(c,e-m.origin.y+(G-Eh)*a).applyMatrix4(f.toCamera);let k=Tp(p,p.w*.5*(1+(g[0]*o.x+g[4]*o.y)/-o.z-g[8])-.5,p.h*.5*(1-(g[1]*o.x+g[5]*o.y)/-o.z+g[9])-.5);if(k<0)continue;let J=h[G];J.n++,J.x+=P,J.y+=k,J.xx+=P*P,J.xy+=P*k,J.yy+=k*k}}let b=h.map(({n:C,x:M,y:v,xx:w,xy:B,yy:x})=>{let D=Math.sqrt((w*C-M*M)*(x*C-v*v));return C>200&&D>16*C*C?(B*C-M*v)/D:0});r.push(b)}let l=Rp(r,i);if(l!==void 0)return e+l*a}function Rp(n,e){let t=new Float64Array(n[0]?.length??0),i=[];for(let p of n){let g=Math.max(...p),h=p.indexOf(g);if(!(g>.5&&h>0&&h<p.length-1&&g-Math.min(...p)>.06))continue;let I=p.reduce((E,b)=>E+b,0)/p.length;for(let E=0;E<p.length;E++)t[E]+=p[E]-I;i.push(h)}if(e?.push(...i.map(p=>p-(t.length>>1))),i.length<6)return;let a=0,s=1/0;for(let p=0;p<t.length;p++)t[p]>t[a]&&(a=p),s=Math.min(s,t[p]);if(a===0||a===t.length-1)return;let r=(t[a]+s)/2,A=a,o=a;for(;A>0&&t[A-1]>r;)A--;for(;o<t.length-1&&t[o+1]>r;)o++;let c=Math.max(1,(o-A)/2);if(i.filter(p=>Math.abs(p-a)<=c).length*2<=i.length)return;let l=t[a-1],d=t[a],m=t[a+1],u=l-2*d+m,f=u<0?Math.max(-.5,Math.min(.5,.5*(l-m)/u)):0;return a+f-(t.length>>1)}var Fp=[[-.29,.43,-.255,.29,.49,.255],[-.29,.91,-.255,.29,1.01,-.195],[-.29,.52,-.255,.29,.56,-.195],[-.24,.34,-.23,.24,.43,-.19],[-.24,.34,.19,.24,.43,.23],...[-1,1].flatMap(n=>[[n*.235-.034,0,.175,n*.235+.034,.43,.243],[n*.235-.034,0,-.25,n*.235+.034,1.01,-.182],[n*.235-.025,.14,-.2,n*.235+.025,.19,.2],[n*.235-.026,.34,-.2,n*.235+.026,.43,.2]]),...[-2,-1,0,1,2].map(n=>[n*.083-.021,.56,-.238,n*.083+.021,.91,-.195]),[-.67,-.05,-.62,.67,0,.62]];function Up(n,e,t,i,a=128,s=112,r=.002){let A=new It(55,a/s,.05,12);A.position.fromArray(n),A.lookAt(new F().fromArray(e)),A.updateMatrixWorld();let o={time:i,width:a,height:s,depth:new Float32Array(a*s),pose:A.matrixWorld.toArray(),projection:A.projectionMatrix.toArray(),uv:new je().toArray()},c=new Lt(o),l=new F,d=1+i;for(let m=0;m<s;m++)for(let u=0;u<a;u++){c.point(u,m,1,l).sub(A.position);let f=1/(l.x||1e-10),p=1/(l.y||1e-10),g=1/(l.z||1e-10),h=1/0;for(let I of t){let E=(I[0]-n[0])*f,b=(I[3]-n[0])*f,C=(I[1]-n[1])*p,M=(I[4]-n[1])*p,v=(I[2]-n[2])*g,w=(I[5]-n[2])*g,B=Math.max(Math.min(E,b),Math.min(C,M),Math.min(v,w));B>0&&B<h&&B<=Math.min(Math.max(E,b),Math.max(C,M),Math.max(v,w))&&(h=B)}d=Math.imul(d,1664525)+1013904223>>>0,isFinite(h)&&(o.depth[m*a+u]=h+r*(d/2147483648-1))}return o}var Np=40;function eC(n){let e=.62+n*Math.PI*2/Np;return Up([1.37*Math.sin(e),1.02+.32*Math.cos(2*e),1.37*Math.cos(e)],[0,.46,0],Fp,100*n)}var Pp;function aC(n,e,t,i,a=Pp??=new Kt(!1)){let s=kp(a,e),r=a.space("render-out",Math.max(4,t*i*4));return Lp(a,s,Math.floor(e.length/9),n,t,i,r),new Float32Array(a.buffer,r,t*i).slice()}function kp(n,e){let t=3*Math.floor(e.length/9),i=n.space("render-positions",Math.max(4,12*t)),a=new Float32Array(n.buffer,i,3*t);for(let s=0;s<t;s++)a[s]=e[3*s],a[t+s]=e[3*s+1],a[2*t+s]=e[3*s+2];return i}function Lp(n,e,t,i,a,s,r){let A=n.space("render-mvp",128);new Float64Array(n.buffer,A,16).set(new je().fromArray(i.f.projection).multiply(i.toCamera).elements),new Float32Array(n.buffer,r,a*s).fill(0);let o=16/yh(16,a),c=Math.max(o,Math.ceil(s/n.threads/o)*o),l=Math.ceil(s/c);n.parallel(io,[l,e,t,A,a,s,r,c],l)}var yh=(n,e)=>e?yh(e,n%e):n;export{_h as a,Dh as b,ii as c,Oa as d,xi as e,Ga as f,Nt as g,bc as h,sa as i,Vt as j,Cs as k,Di as l,kt as m,On as n,Ha as o,pi as p,Dt as q,Qh as r,Kh as s,ze as t,fi as u,F as v,Ue as w,za as x,In as y,$t as z,Si as A,Vi as B,je as C,qt as D,Bi as E,Le as F,qn as G,Qt as H,bt as I,Pt as J,En as K,jt as L,It as M,Oi as N,qr as O,jr as P,Xt as Q,yn as R,Yn as S,Ya as T,Za as U,Kr as V,Jr as W,Zn as X,Yr as Y,$a as Z,Xr as _,Zr as $,$r as aa,ea as ba,eA as ca,tA as da,iA as ea,nA as fa,na as ga,rA as ha,tt as ia,oA as ja,hA as ka,lA as la,dA as ma,ah as na,Zb as oa,$b as pa,eE as qa,tE as ra,iE as sa,nE as ta,aE as ua,sE as va,rE as wa,AE as xa,oE as ya,Ap as za,op as Aa,cp as Ba,hp as Ca,lp as Da,dp as Ea,fp as Fa,up as Ga,Kt as Ha,gp as Ia,dE as Ja,mp as Ka,Lt as La,fE as Ma,uE as Na,gE as Oa,RE as Pa,Bp as Qa,FE as Ra,xp as Sa,UE as Ta,NE as Ua,Jt as Va,Ti as Wa,da as Xa,fr as Ya,Ao as Za,ur as _a,mh as $a,Ih as ab,Sp as bb,zE as cb,VE as db,KE as eb,JE as fb,YE as gb,aC as hb,Np as ib,eC as jb};
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2025 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
