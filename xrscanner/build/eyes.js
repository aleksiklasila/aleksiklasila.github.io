var Fe=0,Ne=1,Ue=2,Pe=3,Le=4,Oe=5,Ge=6,ke=7;var di=300;var de=1e3,Nt=1001,pe=1002;var pi=1006;var Ii=1008;var mi=1009;var Ei=1023;var Jt=2300,Ie=2301,oe=2302,ti=2400,ei=2401,ii=2402;var He="",$="srgb",me="srgb-linear",Ee="linear",Yt="srgb";var Ut=2e3,ni=2001;var Pt=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i===void 0?!1:i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let A=n.indexOf(e);A!==-1&&n.splice(A,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let A=0,s=n.length;A<s;A++)n[A].call(this,t);t.target=null}}},H=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var Er=Math.PI/180,Oi=180/Math.PI;function ze(){let l=Math.random()*4294967295|0,t=Math.random()*4294967295|0,e=Math.random()*4294967295|0,i=Math.random()*4294967295|0;return(H[l&255]+H[l>>8&255]+H[l>>16&255]+H[l>>24&255]+"-"+H[t&255]+H[t>>8&255]+"-"+H[t>>16&15|64]+H[t>>24&255]+"-"+H[e&63|128]+H[e>>8&255]+"-"+H[e>>16&255]+H[e>>24&255]+H[i&255]+H[i>>8&255]+H[i>>16&255]+H[i>>24&255]).toLowerCase()}function R(l,t,e){return Math.max(t,Math.min(e,l))}function Gi(l,t){return(l%t+t)%t}function ae(l,t,e){return(1-e)*l+e*t}var it=class l{constructor(t=0,e=0){l.prototype.isVector2=!0,this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=R(this.x,t.x,e.x),this.y=R(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=R(this.x,t,e),this.y=R(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(R(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(R(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),A=this.x-t.x,s=this.y-t.y;return this.x=A*i-s*n+t.x,this.y=A*n+s*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},ct=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,A,s,r){let a=i[n+0],o=i[n+1],c=i[n+2],h=i[n+3],g=A[s+0],u=A[s+1],f=A[s+2],d=A[s+3];if(r===0){t[e+0]=a,t[e+1]=o,t[e+2]=c,t[e+3]=h;return}if(r===1){t[e+0]=g,t[e+1]=u,t[e+2]=f,t[e+3]=d;return}if(h!==d||a!==g||o!==u||c!==f){let m=1-r,p=a*g+o*u+c*f+h*d,S=p>=0?1:-1,v=1-p*p;if(v>Number.EPSILON){let I=Math.sqrt(v),B=Math.atan2(I,p*S);m=Math.sin(m*B)/I,r=Math.sin(r*B)/I}let M=r*S;if(a=a*m+g*M,o=o*m+u*M,c=c*m+f*M,h=h*m+d*M,m===1-r){let I=1/Math.sqrt(a*a+o*o+c*c+h*h);a*=I,o*=I,c*=I,h*=I}}t[e]=a,t[e+1]=o,t[e+2]=c,t[e+3]=h}static multiplyQuaternionsFlat(t,e,i,n,A,s){let r=i[n],a=i[n+1],o=i[n+2],c=i[n+3],h=A[s],g=A[s+1],u=A[s+2],f=A[s+3];return t[e]=r*f+c*h+a*u-o*g,t[e+1]=a*f+c*g+o*h-r*u,t[e+2]=o*f+c*u+r*g-a*h,t[e+3]=c*f-r*h-a*g-o*u,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,A=t._z,s=t._order,r=Math.cos,a=Math.sin,o=r(i/2),c=r(n/2),h=r(A/2),g=a(i/2),u=a(n/2),f=a(A/2);switch(s){case"XYZ":this._x=g*c*h+o*u*f,this._y=o*u*h-g*c*f,this._z=o*c*f+g*u*h,this._w=o*c*h-g*u*f;break;case"YXZ":this._x=g*c*h+o*u*f,this._y=o*u*h-g*c*f,this._z=o*c*f-g*u*h,this._w=o*c*h+g*u*f;break;case"ZXY":this._x=g*c*h-o*u*f,this._y=o*u*h+g*c*f,this._z=o*c*f+g*u*h,this._w=o*c*h-g*u*f;break;case"ZYX":this._x=g*c*h-o*u*f,this._y=o*u*h+g*c*f,this._z=o*c*f-g*u*h,this._w=o*c*h+g*u*f;break;case"YZX":this._x=g*c*h+o*u*f,this._y=o*u*h+g*c*f,this._z=o*c*f-g*u*h,this._w=o*c*h-g*u*f;break;case"XZY":this._x=g*c*h-o*u*f,this._y=o*u*h-g*c*f,this._z=o*c*f+g*u*h,this._w=o*c*h+g*u*f;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+s)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],A=e[8],s=e[1],r=e[5],a=e[9],o=e[2],c=e[6],h=e[10],g=i+r+h;if(g>0){let u=.5/Math.sqrt(g+1);this._w=.25/u,this._x=(c-a)*u,this._y=(A-o)*u,this._z=(s-n)*u}else if(i>r&&i>h){let u=2*Math.sqrt(1+i-r-h);this._w=(c-a)/u,this._x=.25*u,this._y=(n+s)/u,this._z=(A+o)/u}else if(r>h){let u=2*Math.sqrt(1+r-i-h);this._w=(A-o)/u,this._x=(n+s)/u,this._y=.25*u,this._z=(a+c)/u}else{let u=2*Math.sqrt(1+h-i-r);this._w=(s-n)/u,this._x=(A+o)/u,this._y=(a+c)/u,this._z=.25*u}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(R(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,A=t._z,s=t._w,r=e._x,a=e._y,o=e._z,c=e._w;return this._x=i*c+s*r+n*o-A*a,this._y=n*c+s*a+A*r-i*o,this._z=A*c+s*o+i*a-n*r,this._w=s*c-i*r-n*a-A*o,this._onChangeCallback(),this}slerp(t,e){if(e===0)return this;if(e===1)return this.copy(t);let i=this._x,n=this._y,A=this._z,s=this._w,r=s*t._w+i*t._x+n*t._y+A*t._z;if(r<0?(this._w=-t._w,this._x=-t._x,this._y=-t._y,this._z=-t._z,r=-r):this.copy(t),r>=1)return this._w=s,this._x=i,this._y=n,this._z=A,this;let a=1-r*r;if(a<=Number.EPSILON){let u=1-e;return this._w=u*s+e*this._w,this._x=u*i+e*this._x,this._y=u*n+e*this._y,this._z=u*A+e*this._z,this.normalize(),this}let o=Math.sqrt(a),c=Math.atan2(o,r),h=Math.sin((1-e)*c)/o,g=Math.sin(e*c)/o;return this._w=s*h+this._w*g,this._x=i*h+this._x*g,this._y=n*h+this._y*g,this._z=A*h+this._z*g,this._onChangeCallback(),this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),A=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),A*Math.sin(e),A*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},x=class l{constructor(t=0,e=0,i=0){l.prototype.isVector3=!0,this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(Ai.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(Ai.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,A=t.elements;return this.x=A[0]*e+A[3]*i+A[6]*n,this.y=A[1]*e+A[4]*i+A[7]*n,this.z=A[2]*e+A[5]*i+A[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,A=t.elements,s=1/(A[3]*e+A[7]*i+A[11]*n+A[15]);return this.x=(A[0]*e+A[4]*i+A[8]*n+A[12])*s,this.y=(A[1]*e+A[5]*i+A[9]*n+A[13])*s,this.z=(A[2]*e+A[6]*i+A[10]*n+A[14])*s,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,A=t.x,s=t.y,r=t.z,a=t.w,o=2*(s*n-r*i),c=2*(r*e-A*n),h=2*(A*i-s*e);return this.x=e+a*o+s*h-r*c,this.y=i+a*c+r*o-A*h,this.z=n+a*h+A*c-s*o,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,A=t.elements;return this.x=A[0]*e+A[4]*i+A[8]*n,this.y=A[1]*e+A[5]*i+A[9]*n,this.z=A[2]*e+A[6]*i+A[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=R(this.x,t.x,e.x),this.y=R(this.y,t.y,e.y),this.z=R(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=R(this.x,t,e),this.y=R(this.y,t,e),this.z=R(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(R(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,A=t.z,s=e.x,r=e.y,a=e.z;return this.x=n*a-A*r,this.y=A*s-i*a,this.z=i*r-n*s,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return ce.copy(this).projectOnVector(t),this.sub(ce)}reflect(t){return this.sub(ce.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(R(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,e*4)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,e*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=Math.random()*2-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},ce=new x,Ai=new ct,_=class l{constructor(t,e,i,n,A,s,r,a,o){l.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,A,s,r,a,o)}set(t,e,i,n,A,s,r,a,o){let c=this.elements;return c[0]=t,c[1]=n,c[2]=r,c[3]=e,c[4]=A,c[5]=a,c[6]=i,c[7]=s,c[8]=o,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,A=this.elements,s=i[0],r=i[3],a=i[6],o=i[1],c=i[4],h=i[7],g=i[2],u=i[5],f=i[8],d=n[0],m=n[3],p=n[6],S=n[1],v=n[4],M=n[7],I=n[2],B=n[5],C=n[8];return A[0]=s*d+r*S+a*I,A[3]=s*m+r*v+a*B,A[6]=s*p+r*M+a*C,A[1]=o*d+c*S+h*I,A[4]=o*m+c*v+h*B,A[7]=o*p+c*M+h*C,A[2]=g*d+u*S+f*I,A[5]=g*m+u*v+f*B,A[8]=g*p+u*M+f*C,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],A=t[3],s=t[4],r=t[5],a=t[6],o=t[7],c=t[8];return e*s*c-e*r*o-i*A*c+i*r*a+n*A*o-n*s*a}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],A=t[3],s=t[4],r=t[5],a=t[6],o=t[7],c=t[8],h=c*s-r*o,g=r*a-c*A,u=o*A-s*a,f=e*h+i*g+n*u;if(f===0)return this.set(0,0,0,0,0,0,0,0,0);let d=1/f;return t[0]=h*d,t[1]=(n*o-c*i)*d,t[2]=(r*i-n*s)*d,t[3]=g*d,t[4]=(c*e-n*a)*d,t[5]=(n*A-r*e)*d,t[6]=u*d,t[7]=(i*a-o*e)*d,t[8]=(s*e-i*A)*d,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,A,s,r){let a=Math.cos(A),o=Math.sin(A);return this.set(i*a,i*o,-i*(a*s+o*r)+s+t,-n*o,n*a,-n*(-o*s+a*r)+r+e,0,0,1),this}scale(t,e){return this.premultiply(he.makeScale(t,e)),this}rotate(t){return this.premultiply(he.makeRotation(-t)),this}translate(t,e){return this.premultiply(he.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}},he=new _;function Ce(l){return document.createElementNS("http://www.w3.org/1999/xhtml",l)}var si={};function Be(l){l in si||(si[l]=!0,console.warn(l))}var ri=new _().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),oi=new _().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function ki(){let l={enabled:!0,workingColorSpace:me,spaces:{},convert:function(n,A,s){return this.enabled===!1||A===s||!A||!s||(this.spaces[A].transfer===Yt&&(n.r=rt(n.r),n.g=rt(n.g),n.b=rt(n.b)),this.spaces[A].primaries!==this.spaces[s].primaries&&(n.applyMatrix3(this.spaces[A].toXYZ),n.applyMatrix3(this.spaces[s].fromXYZ)),this.spaces[s].transfer===Yt&&(n.r=Bt(n.r),n.g=Bt(n.g),n.b=Bt(n.b))),n},workingToColorSpace:function(n,A){return this.convert(n,this.workingColorSpace,A)},colorSpaceToWorking:function(n,A){return this.convert(n,A,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===He?Ee:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,A=this.workingColorSpace){return n.fromArray(this.spaces[A].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,A,s){return n.copy(this.spaces[A].toXYZ).multiply(this.spaces[s].fromXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(n,A){return Be("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),l.workingToColorSpace(n,A)},toWorkingColorSpace:function(n,A){return Be("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),l.colorSpaceToWorking(n,A)}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return l.define({[me]:{primaries:t,whitePoint:i,transfer:Ee,toXYZ:ri,fromXYZ:oi,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:$},outputColorSpaceConfig:{drawingBufferColorSpace:$}},[$]:{primaries:t,whitePoint:i,transfer:Yt,toXYZ:ri,fromXYZ:oi,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:$}}}),l}var j=ki();function rt(l){return l<.04045?l*.0773993808:Math.pow(l*.9478672986+.0521327014,2.4)}function Bt(l){return l<.0031308?l*12.92:1.055*Math.pow(l,.41666)-.055}var It,ye=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{It===void 0&&(It=Ce("canvas")),It.width=t.width,It.height=t.height;let n=It.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=It}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=Ce("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),A=n.data;for(let s=0;s<A.length;s++)A[s]=rt(A[s]/255)*255;return i.putImageData(n,0,0),e}else if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(rt(e[i]/255)*255):e[i]=rt(e[i]);return{data:e,width:t.width,height:t.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Hi=0,Me=class{constructor(t=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Hi++}),this.uuid=ze(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):e instanceof VideoFrame?t.set(e.displayHeight,e.displayWidth,0):e!==null?t.set(e.width,e.height,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let A;if(Array.isArray(n)){A=[];for(let s=0,r=n.length;s<r;s++)n[s].isDataTexture?A.push(le(n[s].image)):A.push(le(n[s]))}else A=le(n);i.url=A}return e||(t.images[this.uuid]=i),i}};function le(l){return typeof HTMLImageElement<"u"&&l instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&l instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&l instanceof ImageBitmap?ye.getDataURL(l):l.data?{data:Array.from(l.data),width:l.width,height:l.height,type:l.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}var zi=0,ue=new x,yt=class l extends Pt{constructor(t=l.DEFAULT_IMAGE,e=l.DEFAULT_MAPPING,i=Nt,n=Nt,A=pi,s=Ii,r=Ei,a=mi,o=l.DEFAULT_ANISOTROPY,c=He){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:zi++}),this.uuid=ze(),this.name="",this.source=new Me(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=A,this.minFilter=s,this.anisotropy=o,this.format=r,this.internalFormat=null,this.type=a,this.offset=new it(0,0),this.repeat=new it(1,1),this.center=new it(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new _,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=c,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(ue).x}get height(){return this.source.getSize(ue).y}get depth(){return this.source.getSize(ue).z}get image(){return this.source.data}set image(t=null){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){console.warn(`THREE.Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];if(n===void 0){console.warn(`THREE.Texture.setValues(): property '${e}' does not exist.`);continue}n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==di)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case de:t.x=t.x-Math.floor(t.x);break;case Nt:t.x=t.x<0?0:1;break;case pe:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case de:t.y=t.y-Math.floor(t.y);break;case Nt:t.y=t.y<0?0:1;break;case pe:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};yt.DEFAULT_IMAGE=null;yt.DEFAULT_MAPPING=di;yt.DEFAULT_ANISOTROPY=1;var W=class l{constructor(t,e,i,n,A,s,r,a,o,c,h,g,u,f,d,m){l.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,A,s,r,a,o,c,h,g,u,f,d,m)}set(t,e,i,n,A,s,r,a,o,c,h,g,u,f,d,m){let p=this.elements;return p[0]=t,p[4]=e,p[8]=i,p[12]=n,p[1]=A,p[5]=s,p[9]=r,p[13]=a,p[2]=o,p[6]=c,p[10]=h,p[14]=g,p[3]=u,p[7]=f,p[11]=d,p[15]=m,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new l().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){let e=this.elements,i=t.elements,n=1/mt.setFromMatrixColumn(t,0).length(),A=1/mt.setFromMatrixColumn(t,1).length(),s=1/mt.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*A,e[5]=i[5]*A,e[6]=i[6]*A,e[7]=0,e[8]=i[8]*s,e[9]=i[9]*s,e[10]=i[10]*s,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,A=t.z,s=Math.cos(i),r=Math.sin(i),a=Math.cos(n),o=Math.sin(n),c=Math.cos(A),h=Math.sin(A);if(t.order==="XYZ"){let g=s*c,u=s*h,f=r*c,d=r*h;e[0]=a*c,e[4]=-a*h,e[8]=o,e[1]=u+f*o,e[5]=g-d*o,e[9]=-r*a,e[2]=d-g*o,e[6]=f+u*o,e[10]=s*a}else if(t.order==="YXZ"){let g=a*c,u=a*h,f=o*c,d=o*h;e[0]=g+d*r,e[4]=f*r-u,e[8]=s*o,e[1]=s*h,e[5]=s*c,e[9]=-r,e[2]=u*r-f,e[6]=d+g*r,e[10]=s*a}else if(t.order==="ZXY"){let g=a*c,u=a*h,f=o*c,d=o*h;e[0]=g-d*r,e[4]=-s*h,e[8]=f+u*r,e[1]=u+f*r,e[5]=s*c,e[9]=d-g*r,e[2]=-s*o,e[6]=r,e[10]=s*a}else if(t.order==="ZYX"){let g=s*c,u=s*h,f=r*c,d=r*h;e[0]=a*c,e[4]=f*o-u,e[8]=g*o+d,e[1]=a*h,e[5]=d*o+g,e[9]=u*o-f,e[2]=-o,e[6]=r*a,e[10]=s*a}else if(t.order==="YZX"){let g=s*a,u=s*o,f=r*a,d=r*o;e[0]=a*c,e[4]=d-g*h,e[8]=f*h+u,e[1]=h,e[5]=s*c,e[9]=-r*c,e[2]=-o*c,e[6]=u*h+f,e[10]=g-d*h}else if(t.order==="XZY"){let g=s*a,u=s*o,f=r*a,d=r*o;e[0]=a*c,e[4]=-h,e[8]=o*c,e[1]=g*h+d,e[5]=s*c,e[9]=u*h-f,e[2]=f*h-u,e[6]=r*c,e[10]=d*h+g}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(qi,t,Vi)}lookAt(t,e,i){let n=this.elements;return X.subVectors(t,e),X.lengthSq()===0&&(X.z=1),X.normalize(),ot.crossVectors(i,X),ot.lengthSq()===0&&(Math.abs(i.z)===1?X.x+=1e-4:X.z+=1e-4,X.normalize(),ot.crossVectors(i,X)),ot.normalize(),zt.crossVectors(X,ot),n[0]=ot.x,n[4]=zt.x,n[8]=X.x,n[1]=ot.y,n[5]=zt.y,n[9]=X.y,n[2]=ot.z,n[6]=zt.z,n[10]=X.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,A=this.elements,s=i[0],r=i[4],a=i[8],o=i[12],c=i[1],h=i[5],g=i[9],u=i[13],f=i[2],d=i[6],m=i[10],p=i[14],S=i[3],v=i[7],M=i[11],I=i[15],B=n[0],C=n[4],y=n[8],w=n[12],P=n[1],D=n[5],b=n[9],N=n[13],O=n[2],T=n[6],G=n[10],U=n[14],J=n[3],q=n[7],V=n[11],K=n[15];return A[0]=s*B+r*P+a*O+o*J,A[4]=s*C+r*D+a*T+o*q,A[8]=s*y+r*b+a*G+o*V,A[12]=s*w+r*N+a*U+o*K,A[1]=c*B+h*P+g*O+u*J,A[5]=c*C+h*D+g*T+u*q,A[9]=c*y+h*b+g*G+u*V,A[13]=c*w+h*N+g*U+u*K,A[2]=f*B+d*P+m*O+p*J,A[6]=f*C+d*D+m*T+p*q,A[10]=f*y+d*b+m*G+p*V,A[14]=f*w+d*N+m*U+p*K,A[3]=S*B+v*P+M*O+I*J,A[7]=S*C+v*D+M*T+I*q,A[11]=S*y+v*b+M*G+I*V,A[15]=S*w+v*N+M*U+I*K,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],A=t[12],s=t[1],r=t[5],a=t[9],o=t[13],c=t[2],h=t[6],g=t[10],u=t[14],f=t[3],d=t[7],m=t[11],p=t[15];return f*(+A*a*h-n*o*h-A*r*g+i*o*g+n*r*u-i*a*u)+d*(+e*a*u-e*o*g+A*s*g-n*s*u+n*o*c-A*a*c)+m*(+e*o*h-e*r*u-A*s*h+i*s*u+A*r*c-i*o*c)+p*(-n*r*c-e*a*h+e*r*g+n*s*h-i*s*g+i*a*c)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],A=t[3],s=t[4],r=t[5],a=t[6],o=t[7],c=t[8],h=t[9],g=t[10],u=t[11],f=t[12],d=t[13],m=t[14],p=t[15],S=h*m*o-d*g*o+d*a*u-r*m*u-h*a*p+r*g*p,v=f*g*o-c*m*o-f*a*u+s*m*u+c*a*p-s*g*p,M=c*d*o-f*h*o+f*r*u-s*d*u-c*r*p+s*h*p,I=f*h*a-c*d*a-f*r*g+s*d*g+c*r*m-s*h*m,B=e*S+i*v+n*M+A*I;if(B===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let C=1/B;return t[0]=S*C,t[1]=(d*g*A-h*m*A-d*n*u+i*m*u+h*n*p-i*g*p)*C,t[2]=(r*m*A-d*a*A+d*n*o-i*m*o-r*n*p+i*a*p)*C,t[3]=(h*a*A-r*g*A-h*n*o+i*g*o+r*n*u-i*a*u)*C,t[4]=v*C,t[5]=(c*m*A-f*g*A+f*n*u-e*m*u-c*n*p+e*g*p)*C,t[6]=(f*a*A-s*m*A-f*n*o+e*m*o+s*n*p-e*a*p)*C,t[7]=(s*g*A-c*a*A+c*n*o-e*g*o-s*n*u+e*a*u)*C,t[8]=M*C,t[9]=(f*h*A-c*d*A-f*i*u+e*d*u+c*i*p-e*h*p)*C,t[10]=(s*d*A-f*r*A+f*i*o-e*d*o-s*i*p+e*r*p)*C,t[11]=(c*r*A-s*h*A-c*i*o+e*h*o+s*i*u-e*r*u)*C,t[12]=I*C,t[13]=(c*d*n-f*h*n+f*i*g-e*d*g-c*i*m+e*h*m)*C,t[14]=(f*r*n-s*d*n-f*i*a+e*d*a+s*i*m-e*r*m)*C,t[15]=(s*h*n-c*r*n+c*i*a-e*h*a-s*i*g+e*r*g)*C,this}scale(t){let e=this.elements,i=t.x,n=t.y,A=t.z;return e[0]*=i,e[4]*=n,e[8]*=A,e[1]*=i,e[5]*=n,e[9]*=A,e[2]*=i,e[6]*=n,e[10]*=A,e[3]*=i,e[7]*=n,e[11]*=A,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),A=1-i,s=t.x,r=t.y,a=t.z,o=A*s,c=A*r;return this.set(o*s+i,o*r-n*a,o*a+n*r,0,o*r+n*a,c*r+i,c*a-n*s,0,o*a-n*r,c*a+n*s,A*a*a+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,A,s){return this.set(1,i,A,0,t,1,s,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,A=e._x,s=e._y,r=e._z,a=e._w,o=A+A,c=s+s,h=r+r,g=A*o,u=A*c,f=A*h,d=s*c,m=s*h,p=r*h,S=a*o,v=a*c,M=a*h,I=i.x,B=i.y,C=i.z;return n[0]=(1-(d+p))*I,n[1]=(u+M)*I,n[2]=(f-v)*I,n[3]=0,n[4]=(u-M)*B,n[5]=(1-(g+p))*B,n[6]=(m+S)*B,n[7]=0,n[8]=(f+v)*C,n[9]=(m-S)*C,n[10]=(1-(g+d))*C,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements,A=mt.set(n[0],n[1],n[2]).length(),s=mt.set(n[4],n[5],n[6]).length(),r=mt.set(n[8],n[9],n[10]).length();this.determinant()<0&&(A=-A),t.x=n[12],t.y=n[13],t.z=n[14],et.copy(this);let o=1/A,c=1/s,h=1/r;return et.elements[0]*=o,et.elements[1]*=o,et.elements[2]*=o,et.elements[4]*=c,et.elements[5]*=c,et.elements[6]*=c,et.elements[8]*=h,et.elements[9]*=h,et.elements[10]*=h,e.setFromRotationMatrix(et),i.x=A,i.y=s,i.z=r,this}makePerspective(t,e,i,n,A,s,r=Ut,a=!1){let o=this.elements,c=2*A/(e-t),h=2*A/(i-n),g=(e+t)/(e-t),u=(i+n)/(i-n),f,d;if(a)f=A/(s-A),d=s*A/(s-A);else if(r===Ut)f=-(s+A)/(s-A),d=-2*s*A/(s-A);else if(r===ni)f=-s/(s-A),d=-s*A/(s-A);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+r);return o[0]=c,o[4]=0,o[8]=g,o[12]=0,o[1]=0,o[5]=h,o[9]=u,o[13]=0,o[2]=0,o[6]=0,o[10]=f,o[14]=d,o[3]=0,o[7]=0,o[11]=-1,o[15]=0,this}makeOrthographic(t,e,i,n,A,s,r=Ut,a=!1){let o=this.elements,c=2/(e-t),h=2/(i-n),g=-(e+t)/(e-t),u=-(i+n)/(i-n),f,d;if(a)f=1/(s-A),d=s/(s-A);else if(r===Ut)f=-2/(s-A),d=-(s+A)/(s-A);else if(r===ni)f=-1/(s-A),d=-A/(s-A);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+r);return o[0]=c,o[4]=0,o[8]=0,o[12]=g,o[1]=0,o[5]=h,o[9]=0,o[13]=u,o[2]=0,o[6]=0,o[10]=f,o[14]=d,o[3]=0,o[7]=0,o[11]=0,o[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}},mt=new x,et=new W,qi=new x(0,0,0),Vi=new x(1,1,1),ot=new x,zt=new x,X=new x,ai=new W,ci=new ct,Lt=class l{constructor(t=0,e=0,i=0,n=l.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,A=n[0],s=n[4],r=n[8],a=n[1],o=n[5],c=n[9],h=n[2],g=n[6],u=n[10];switch(e){case"XYZ":this._y=Math.asin(R(r,-1,1)),Math.abs(r)<.9999999?(this._x=Math.atan2(-c,u),this._z=Math.atan2(-s,A)):(this._x=Math.atan2(g,o),this._z=0);break;case"YXZ":this._x=Math.asin(-R(c,-1,1)),Math.abs(c)<.9999999?(this._y=Math.atan2(r,u),this._z=Math.atan2(a,o)):(this._y=Math.atan2(-h,A),this._z=0);break;case"ZXY":this._x=Math.asin(R(g,-1,1)),Math.abs(g)<.9999999?(this._y=Math.atan2(-h,u),this._z=Math.atan2(-s,o)):(this._y=0,this._z=Math.atan2(a,A));break;case"ZYX":this._y=Math.asin(-R(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(g,u),this._z=Math.atan2(a,A)):(this._x=0,this._z=Math.atan2(-s,o));break;case"YZX":this._z=Math.asin(R(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(-c,o),this._y=Math.atan2(-h,A)):(this._x=0,this._y=Math.atan2(r,u));break;case"XZY":this._z=Math.asin(-R(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(g,o),this._y=Math.atan2(r,A)):(this._x=Math.atan2(-c,u),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return ai.makeRotationFromQuaternion(t),this.setFromRotationMatrix(ai,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return ci.setFromEuler(this),this.setFromQuaternion(ci,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Lt.DEFAULT_ORDER="XYZ";var Kt=class{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}},Wi=0,hi=new x,Et=new ct,st=new W,qt=new x,Ft=new x,Yi=new x,Ji=new ct,li=new x(1,0,0),ui=new x(0,1,0),gi=new x(0,0,1),fi={type:"added"},Ki={type:"removed"},Ct={type:"childadded",child:null},ge={type:"childremoved",child:null},Ot=class l extends Pt{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Wi++}),this.uuid=ze(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=l.DEFAULT_UP.clone();let t=new x,e=new Lt,i=new ct,n=new x(1,1,1);function A(){i.setFromEuler(e,!1)}function s(){e.setFromQuaternion(i,void 0,!1)}e._onChange(A),i._onChange(s),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new W},normalMatrix:{value:new _}}),this.matrix=new W,this.matrixWorld=new W,this.matrixAutoUpdate=l.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=l.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Kt,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Et.setFromAxisAngle(t,e),this.quaternion.multiply(Et),this}rotateOnWorldAxis(t,e){return Et.setFromAxisAngle(t,e),this.quaternion.premultiply(Et),this}rotateX(t){return this.rotateOnAxis(li,t)}rotateY(t){return this.rotateOnAxis(ui,t)}rotateZ(t){return this.rotateOnAxis(gi,t)}translateOnAxis(t,e){return hi.copy(t).applyQuaternion(this.quaternion),this.position.add(hi.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(li,t)}translateY(t){return this.translateOnAxis(ui,t)}translateZ(t){return this.translateOnAxis(gi,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(st.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?qt.copy(t):qt.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),Ft.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?st.lookAt(Ft,qt,this.up):st.lookAt(qt,Ft,this.up),this.quaternion.setFromRotationMatrix(st),n&&(st.extractRotation(n.matrixWorld),Et.setFromRotationMatrix(st),this.quaternion.premultiply(Et.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(fi),Ct.child=t,this.dispatchEvent(Ct),Ct.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Ki),ge.child=t,this.dispatchEvent(ge),ge.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),st.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),st.multiply(t.parent.matrixWorld)),t.applyMatrix4(st),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(fi),Ct.child=t,this.dispatchEvent(Ct),Ct.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let s=this.children[i].getObjectByProperty(t,e);if(s!==void 0)return s}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let A=0,s=n.length;A<s;A++)n[A].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ft,t,Yi),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ft,Ji,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e){let i=this.parent;if(t===!0&&i!==null&&i.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),e===!0){let n=this.children;for(let A=0,s=n.length;A<s;A++)n[A].updateWorldMatrix(!1,!0)}}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.castShadow===!0&&(n.castShadow=!0),this.receiveShadow===!0&&(n.receiveShadow=!0),this.visible===!1&&(n.visible=!1),this.frustumCulled===!1&&(n.frustumCulled=!1),this.renderOrder!==0&&(n.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(n.matrixAutoUpdate=!1),this.isInstancedMesh&&(n.type="InstancedMesh",n.count=this.count,n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(r=>({...r,boundingBox:r.boundingBox?r.boundingBox.toJSON():void 0,boundingSphere:r.boundingSphere?r.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(r=>({...r})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON()));function A(r,a){return r[a.uuid]===void 0&&(r[a.uuid]=a.toJSON(t)),a.uuid}if(this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=A(t.geometries,this.geometry);let r=this.geometry.parameters;if(r!==void 0&&r.shapes!==void 0){let a=r.shapes;if(Array.isArray(a))for(let o=0,c=a.length;o<c;o++){let h=a[o];A(t.shapes,h)}else A(t.shapes,a)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(A(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let r=[];for(let a=0,o=this.material.length;a<o;a++)r.push(A(t.materials,this.material[a]));n.material=r}else n.material=A(t.materials,this.material);if(this.children.length>0){n.children=[];for(let r=0;r<this.children.length;r++)n.children.push(this.children[r].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let r=0;r<this.animations.length;r++){let a=this.animations[r];n.animations.push(A(t.animations,a))}}if(e){let r=s(t.geometries),a=s(t.materials),o=s(t.textures),c=s(t.images),h=s(t.shapes),g=s(t.skeletons),u=s(t.animations),f=s(t.nodes);r.length>0&&(i.geometries=r),a.length>0&&(i.materials=a),o.length>0&&(i.textures=o),c.length>0&&(i.images=c),h.length>0&&(i.shapes=h),g.length>0&&(i.skeletons=g),u.length>0&&(i.animations=u),f.length>0&&(i.nodes=f)}return i.object=n,i;function s(r){let a=[];for(let o in r){let c=r[o];delete c.metadata,a.push(c)}return a}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}};Ot.DEFAULT_UP=new x(0,1,0);Ot.DEFAULT_MATRIX_AUTO_UPDATE=!0;Ot.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Ci={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},at={h:0,s:0,l:0},Vt={h:0,s:0,l:0};function fe(l,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?l+(t-l)*6*e:e<1/2?t:e<2/3?l+(t-l)*6*(2/3-e):l}var k=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=$){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,j.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=j.workingColorSpace){return this.r=t,this.g=e,this.b=i,j.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=j.workingColorSpace){if(t=Gi(t,1),e=R(e,0,1),i=R(i,0,1),e===0)this.r=this.g=this.b=i;else{let A=i<=.5?i*(1+e):i+e-i*e,s=2*i-A;this.r=fe(s,A,t+1/3),this.g=fe(s,A,t),this.b=fe(s,A,t-1/3)}return j.colorSpaceToWorking(this,n),this}setStyle(t,e=$){function i(A){A!==void 0&&parseFloat(A)<1&&console.warn("THREE.Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let A,s=n[1],r=n[2];switch(s){case"rgb":case"rgba":if(A=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(r))return i(A[4]),this.setRGB(Math.min(255,parseInt(A[1],10))/255,Math.min(255,parseInt(A[2],10))/255,Math.min(255,parseInt(A[3],10))/255,e);if(A=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(r))return i(A[4]),this.setRGB(Math.min(100,parseInt(A[1],10))/100,Math.min(100,parseInt(A[2],10))/100,Math.min(100,parseInt(A[3],10))/100,e);break;case"hsl":case"hsla":if(A=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(r))return i(A[4]),this.setHSL(parseFloat(A[1])/360,parseFloat(A[2])/100,parseFloat(A[3])/100,e);break;default:console.warn("THREE.Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let A=n[1],s=A.length;if(s===3)return this.setRGB(parseInt(A.charAt(0),16)/15,parseInt(A.charAt(1),16)/15,parseInt(A.charAt(2),16)/15,e);if(s===6)return this.setHex(parseInt(A,16),e);console.warn("THREE.Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=$){let i=Ci[t.toLowerCase()];return i!==void 0?this.setHex(i,e):console.warn("THREE.Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=rt(t.r),this.g=rt(t.g),this.b=rt(t.b),this}copyLinearToSRGB(t){return this.r=Bt(t.r),this.g=Bt(t.g),this.b=Bt(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=$){return j.workingToColorSpace(z.copy(this),t),Math.round(R(z.r*255,0,255))*65536+Math.round(R(z.g*255,0,255))*256+Math.round(R(z.b*255,0,255))}getHexString(t=$){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=j.workingColorSpace){j.workingToColorSpace(z.copy(this),e);let i=z.r,n=z.g,A=z.b,s=Math.max(i,n,A),r=Math.min(i,n,A),a,o,c=(r+s)/2;if(r===s)a=0,o=0;else{let h=s-r;switch(o=c<=.5?h/(s+r):h/(2-s-r),s){case i:a=(n-A)/h+(n<A?6:0);break;case n:a=(A-i)/h+2;break;case A:a=(i-n)/h+4;break}a/=6}return t.h=a,t.s=o,t.l=c,t}getRGB(t,e=j.workingColorSpace){return j.workingToColorSpace(z.copy(this),e),t.r=z.r,t.g=z.g,t.b=z.b,t}getStyle(t=$){j.workingToColorSpace(z.copy(this),t);let e=z.r,i=z.g,n=z.b;return t!==$?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(e*255)},${Math.round(i*255)},${Math.round(n*255)})`}offsetHSL(t,e,i){return this.getHSL(at),this.setHSL(at.h+t,at.s+e,at.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(at),t.getHSL(Vt);let i=ae(at.h,Vt.h,e),n=ae(at.s,Vt.s,e),A=ae(at.l,Vt.l,e);return this.setHSL(i,n,A),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,A=t.elements;return this.r=A[0]*e+A[3]*i+A[6]*n,this.g=A[1]*e+A[4]*i+A[7]*n,this.b=A[2]*e+A[5]*i+A[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},z=new k;k.NAMES=Ci;function Bi(l){let t={};for(let e in l){t[e]={};for(let i in l[e]){let n=l[e][i];n&&(n.isColor||n.isMatrix3||n.isMatrix4||n.isVector2||n.isVector3||n.isVector4||n.isTexture||n.isQuaternion)?n.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone():Array.isArray(n)?t[e][i]=n.slice():t[e][i]=n}}return t}function Y(l){let t={};for(let e=0;e<l.length;e++){let i=Bi(l[e]);for(let n in i)t[n]=i[n]}return t}function Wt(l,t){return!l||l.constructor===t?l:typeof t.BYTES_PER_ELEMENT=="number"?new t(l):Array.prototype.slice.call(l)}function Xi(l){return ArrayBuffer.isView(l)&&!(l instanceof DataView)}var Mt=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],A=e[i-1];i:{t:{let s;e:{n:if(!(t<n)){for(let r=i+2;;){if(n===void 0){if(t<A)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===r)break;if(A=n,n=e[++i],t<n)break t}s=e.length;break e}if(!(t>=A)){let r=e[1];t<r&&(i=2,A=r);for(let a=i-2;;){if(A===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===a)break;if(n=A,A=e[--i-1],t>=A)break t}s=i,i=0;break e}break i}for(;i<s;){let r=i+s>>>1;t<e[r]?s=r:i=r+1}if(n=e[i],A=e[i-1],A===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,A,n)}return this.interpolate_(i,A,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,A=t*n;for(let s=0;s!==n;++s)e[s]=i[A+s];return e}interpolate_(){throw new Error("call to abstract method")}intervalChanged_(){}},xe=class extends Mt{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:ti,endingEnd:ti}}intervalChanged_(t,e,i){let n=this.parameterPositions,A=t-2,s=t+1,r=n[A],a=n[s];if(r===void 0)switch(this.getSettings_().endingStart){case ei:A=t,r=2*e-i;break;case ii:A=n.length-2,r=e+n[A]-n[A+1];break;default:A=t,r=i}if(a===void 0)switch(this.getSettings_().endingEnd){case ei:s=t,a=2*i-e;break;case ii:s=1,a=i+n[1]-n[0];break;default:s=t-1,a=e}let o=(i-e)*.5,c=this.valueSize;this._weightPrev=o/(e-r),this._weightNext=o/(a-i),this._offsetPrev=A*c,this._offsetNext=s*c}interpolate_(t,e,i,n){let A=this.resultBuffer,s=this.sampleValues,r=this.valueSize,a=t*r,o=a-r,c=this._offsetPrev,h=this._offsetNext,g=this._weightPrev,u=this._weightNext,f=(i-e)/(n-e),d=f*f,m=d*f,p=-g*m+2*g*d-g*f,S=(1+g)*m+(-1.5-2*g)*d+(-.5+g)*f+1,v=(-1-u)*m+(1.5+u)*d+.5*f,M=u*m-u*d;for(let I=0;I!==r;++I)A[I]=p*s[c+I]+S*s[o+I]+v*s[a+I]+M*s[h+I];return A}},_e=class extends Mt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let A=this.resultBuffer,s=this.sampleValues,r=this.valueSize,a=t*r,o=a-r,c=(i-e)/(n-e),h=1-c;for(let g=0;g!==r;++g)A[g]=s[o+g]*h+s[a+g]*c;return A}},Se=class extends Mt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},tt=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=Wt(e,this.TimeBufferType),this.values=Wt(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:Wt(t.times,Array),values:Wt(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n)}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new Se(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new _e(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new xe(this.times,this.values,this.getValueSize(),t)}setInterpolation(t){let e;switch(t){case Jt:e=this.InterpolantFactoryMethodDiscrete;break;case Ie:e=this.InterpolantFactoryMethodLinear;break;case oe:e=this.InterpolantFactoryMethodSmooth;break}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0)if(t!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw new Error(i);return console.warn("THREE.KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Jt;case this.InterpolantFactoryMethodLinear:return Ie;case this.InterpolantFactoryMethodSmooth:return oe}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t}return this}trim(t,e){let i=this.times,n=i.length,A=0,s=n-1;for(;A!==n&&i[A]<t;)++A;for(;s!==-1&&i[s]>e;)--s;if(++s,A!==0||s!==n){A>=s&&(s=Math.max(s,1),A=s-1);let r=this.getValueSize();this.times=i.slice(A,s),this.values=this.values.slice(A*r,s*r)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(console.error("THREE.KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,A=i.length;A===0&&(console.error("THREE.KeyframeTrack: Track is empty.",this),t=!1);let s=null;for(let r=0;r!==A;r++){let a=i[r];if(typeof a=="number"&&isNaN(a)){console.error("THREE.KeyframeTrack: Time is not a valid number.",this,r,a),t=!1;break}if(s!==null&&s>a){console.error("THREE.KeyframeTrack: Out of order keys.",this,r,a,s),t=!1;break}s=a}if(n!==void 0&&Xi(n))for(let r=0,a=n.length;r!==a;++r){let o=n[r];if(isNaN(o)){console.error("THREE.KeyframeTrack: Value is not a valid number.",this,r,o),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===oe,A=t.length-1,s=1;for(let r=1;r<A;++r){let a=!1,o=t[r],c=t[r+1];if(o!==c&&(r!==1||o!==t[0]))if(n)a=!0;else{let h=r*i,g=h-i,u=h+i;for(let f=0;f!==i;++f){let d=e[h+f];if(d!==e[g+f]||d!==e[u+f]){a=!0;break}}}if(a){if(r!==s){t[s]=t[r];let h=r*i,g=s*i;for(let u=0;u!==i;++u)e[g+u]=e[h+u]}++s}}if(A>0){t[s]=t[A];for(let r=A*i,a=s*i,o=0;o!==i;++o)e[a+o]=e[r+o];++s}return s!==t.length?(this.times=t.slice(0,s),this.values=e.slice(0,s*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=this.constructor,n=new i(this.name,t,e);return n.createInterpolant=this.createInterpolant,n}};tt.prototype.ValueTypeName="";tt.prototype.TimeBufferType=Float32Array;tt.prototype.ValueBufferType=Float32Array;tt.prototype.DefaultInterpolation=Ie;var ut=class extends tt{constructor(t,e,i){super(t,e,i)}};ut.prototype.ValueTypeName="bool";ut.prototype.ValueBufferType=Array;ut.prototype.DefaultInterpolation=Jt;ut.prototype.InterpolantFactoryMethodLinear=void 0;ut.prototype.InterpolantFactoryMethodSmooth=void 0;var Qe=class extends tt{constructor(t,e,i,n){super(t,e,i,n)}};Qe.prototype.ValueTypeName="color";var we=class extends tt{constructor(t,e,i,n){super(t,e,i,n)}};we.prototype.ValueTypeName="number";var ve=class extends Mt{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let A=this.resultBuffer,s=this.sampleValues,r=this.valueSize,a=(i-e)/(n-e),o=t*r;for(let c=o+r;o!==c;o+=4)ct.slerpFlat(A,0,s,o-r,s,o,a);return A}},Xt=class extends tt{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new ve(this.times,this.values,this.getValueSize(),t)}};Xt.prototype.ValueTypeName="quaternion";Xt.prototype.InterpolantFactoryMethodSmooth=void 0;var gt=class extends tt{constructor(t,e,i){super(t,e,i)}};gt.prototype.ValueTypeName="string";gt.prototype.ValueBufferType=Array;gt.prototype.DefaultInterpolation=Jt;gt.prototype.InterpolantFactoryMethodLinear=void 0;gt.prototype.InterpolantFactoryMethodSmooth=void 0;var De=class extends tt{constructor(t,e,i,n){super(t,e,i,n)}};De.prototype.ValueTypeName="vector";var be=class{constructor(t,e,i){let n=this,A=!1,s=0,r=0,a,o=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this.abortController=new AbortController,this.itemStart=function(c){r++,A===!1&&n.onStart!==void 0&&n.onStart(c,s,r),A=!0},this.itemEnd=function(c){s++,n.onProgress!==void 0&&n.onProgress(c,s,r),s===r&&(A=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(c){n.onError!==void 0&&n.onError(c)},this.resolveURL=function(c){return a?a(c):c},this.setURLModifier=function(c){return a=c,this},this.addHandler=function(c,h){return o.push(c,h),this},this.removeHandler=function(c){let h=o.indexOf(c);return h!==-1&&o.splice(h,2),this},this.getHandler=function(c){for(let h=0,g=o.length;h<g;h+=2){let u=o[h],f=o[h+1];if(u.global&&(u.lastIndex=0),u.test(c))return f}return null},this.abort=function(){return this.abortController.abort(),this.abortController=new AbortController,this}}},Zi=new be,Re=class{constructor(t){this.manager=t!==void 0?t:Zi,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={}}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,A){i.load(t,n,e,A)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}abort(){return this}};Re.DEFAULT_MATERIAL_NAME="__DEFAULT";var qe="\\[\\]\\.:\\/",ji=new RegExp("["+qe+"]","g"),Ve="[^"+qe+"]",$i="[^"+qe.replace("\\.","")+"]",tn=/((?:WC+[\/:])*)/.source.replace("WC",Ve),en=/(WCOD+)?/.source.replace("WCOD",$i),nn=/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",Ve),An=/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",Ve),sn=new RegExp("^"+tn+en+nn+An+"$"),rn=["material","materials","bones","map"],Te=class{constructor(t,e,i){let n=i||F.parseTrackName(e);this._targetGroup=t,this._bindings=t.subscribe_(e,n)}getValue(t,e){this.bind();let i=this._targetGroup.nCachedObjects_,n=this._bindings[i];n!==void 0&&n.getValue(t,e)}setValue(t,e){let i=this._bindings;for(let n=this._targetGroup.nCachedObjects_,A=i.length;n!==A;++n)i[n].setValue(t,e)}bind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].bind()}unbind(){let t=this._bindings;for(let e=this._targetGroup.nCachedObjects_,i=t.length;e!==i;++e)t[e].unbind()}},F=class l{constructor(t,e,i){this.path=e,this.parsedPath=i||l.parseTrackName(e),this.node=l.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new l.Composite(t,e,i):new l(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(ji,"")}static parseTrackName(t){let e=sn.exec(t);if(e===null)throw new Error("PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let A=i.nodeName.substring(n+1);rn.indexOf(A)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=A)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(A){for(let s=0;s<A.length;s++){let r=A[s];if(r.name===e||r.uuid===e)return r;let a=i(r.children);if(a)return a}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,A=i.length;n!==A;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,A=i.length;n!==A;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,A=i.length;n!==A;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,A=i.length;n!==A;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,A=e.propertyIndex;if(t||(t=l.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){console.warn("THREE.PropertyBinding: No target node found for track: "+this.path+".");return}if(i){let o=e.objectIndex;switch(i){case"materials":if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.materials){console.error("THREE.PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);return}t=t.material.materials;break;case"bones":if(!t.skeleton){console.error("THREE.PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);return}t=t.skeleton.bones;for(let c=0;c<t.length;c++)if(t[c].name===o){o=c;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material){console.error("THREE.PropertyBinding: Can not bind to material as node does not have a material.",this);return}if(!t.material.map){console.error("THREE.PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);return}t=t.material.map;break;default:if(t[i]===void 0){console.error("THREE.PropertyBinding: Can not bind to objectName of node undefined.",this);return}t=t[i]}if(o!==void 0){if(t[o]===void 0){console.error("THREE.PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);return}t=t[o]}}let s=t[n];if(s===void 0){let o=e.nodeName;console.error("THREE.PropertyBinding: Trying to update property for track: "+o+"."+n+" but it wasn't found.",t);return}let r=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?r=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(r=this.Versioning.MatrixWorldNeedsUpdate);let a=this.BindingType.Direct;if(A!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);return}if(!t.geometry.morphAttributes){console.error("THREE.PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);return}t.morphTargetDictionary[A]!==void 0&&(A=t.morphTargetDictionary[A])}a=this.BindingType.ArrayElement,this.resolvedProperty=s,this.propertyIndex=A}else s.fromArray!==void 0&&s.toArray!==void 0?(a=this.BindingType.HasFromToArray,this.resolvedProperty=s):Array.isArray(s)?(a=this.BindingType.EntireArray,this.resolvedProperty=s):this.propertyName=n;this.getValue=this.GetterByBindingType[a],this.setValue=this.SetterByBindingTypeAndVersioning[a][r]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};F.Composite=Te;F.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3};F.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2};F.prototype.GetterByBindingType=[F.prototype._getValue_direct,F.prototype._getValue_array,F.prototype._getValue_arrayElement,F.prototype._getValue_toArray];F.prototype.SetterByBindingTypeAndVersioning=[[F.prototype._setValue_direct,F.prototype._setValue_direct_setNeedsUpdate,F.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[F.prototype._setValue_array,F.prototype._setValue_array_setNeedsUpdate,F.prototype._setValue_array_setMatrixWorldNeedsUpdate],[F.prototype._setValue_arrayElement,F.prototype._setValue_arrayElement_setNeedsUpdate,F.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[F.prototype._setValue_fromArray,F.prototype._setValue_fromArray_setNeedsUpdate,F.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var Cr=new Float32Array(1);typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"180"}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="180");var on=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,an=`#ifdef USE_ALPHAHASH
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
#endif`,cn=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,hn=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,ln=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,un=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,gn=`#ifdef USE_AOMAP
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
#endif`,fn=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,dn=`#ifdef USE_BATCHING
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
#endif`,pn=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,In=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,mn=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,En=`float G_BlinnPhong_Implicit( ) {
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
} // validated`,Cn=`#ifdef USE_IRIDESCENCE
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
#endif`,Bn=`#ifdef USE_BUMPMAP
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
#endif`,yn=`#if NUM_CLIPPING_PLANES > 0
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
#endif`,Mn=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,xn=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,_n=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,Sn=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,Qn=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,wn=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,vn=`#if defined( USE_COLOR_ALPHA )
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
#endif`,Dn=`#define PI 3.141592653589793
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
} // validated`,bn=`#ifdef ENVMAP_TYPE_CUBE_UV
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
#endif`,Rn=`vec3 transformedNormal = objectNormal;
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
#endif`,Tn=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,Fn=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,Nn=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,Un=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,Pn="gl_FragColor = linearToOutputTexel( gl_FragColor );",Ln=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,On=`#ifdef USE_ENVMAP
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
#endif`,Gn=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,kn=`#ifdef USE_ENVMAP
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
#endif`,Hn=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,zn=`#ifdef USE_ENVMAP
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
#endif`,qn=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,Vn=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,Wn=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,Yn=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,Jn=`#ifdef USE_GRADIENTMAP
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
}`,Kn=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,Xn=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,Zn=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,jn=`uniform bool receiveShadow;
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
#endif`,$n=`#ifdef USE_ENVMAP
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
#endif`,tA=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,eA=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,iA=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,nA=`varying vec3 vViewPosition;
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
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,AA=`PhysicalMaterial material;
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
#endif`,sA=`struct PhysicalMaterial {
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
}`,rA=`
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
#endif`,oA=`#if defined( RE_IndirectDiffuse )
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
#endif`,aA=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,cA=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,hA=`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,lA=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,uA=`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,gA=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,fA=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,dA=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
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
#endif`,pA=`#if defined( USE_POINTS_UV )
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
#endif`,IA=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,mA=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,EA=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,CA=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,BA=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,yA=`#ifdef USE_MORPHTARGETS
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
#endif`,MA=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,xA=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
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
vec3 nonPerturbedNormal = normal;`,_A=`#ifdef USE_NORMALMAP_OBJECTSPACE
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
#endif`,SA=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,QA=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,wA=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,vA=`#ifdef USE_NORMALMAP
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
#endif`,DA=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,bA=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,RA=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,TA=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,FA=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,NA=`vec3 packNormalToRGB( const in vec3 normal ) {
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
}`,UA=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,PA=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,LA=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,OA=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,GA=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,kA=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,HA=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,zA=`#if NUM_SPOT_LIGHT_COORDS > 0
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
#endif`,qA=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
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
#endif`,VA=`float getShadowMask() {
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
}`,WA=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,YA=`#ifdef USE_SKINNING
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
#endif`,JA=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,KA=`#ifdef USE_SKINNING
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
#endif`,XA=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,ZA=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,jA=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,$A=`#ifndef saturate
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
vec3 CustomToneMapping( vec3 color ) { return color; }`,ts=`#ifdef USE_TRANSMISSION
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
#endif`,es=`#ifdef USE_TRANSMISSION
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
#endif`,is=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,ns=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,As=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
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
#endif`,ss=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,rs=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,os=`uniform sampler2D t2D;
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
}`,as=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cs=`#ifdef ENVMAP_TYPE_CUBE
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
}`,hs=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,ls=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,us=`#include <common>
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
}`,gs=`#if DEPTH_PACKING == 3200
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
}`,fs=`#define DISTANCE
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
}`,ds=`#define DISTANCE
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
}`,ps=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Is=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,ms=`uniform float scale;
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
}`,Es=`uniform vec3 diffuse;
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
}`,Cs=`#include <common>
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
}`,Bs=`uniform vec3 diffuse;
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
}`,ys=`#define LAMBERT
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
}`,Ms=`#define LAMBERT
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
}`,xs=`#define MATCAP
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
}`,_s=`#define MATCAP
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
}`,Ss=`#define NORMAL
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
}`,Qs=`#define NORMAL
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
}`,ws=`#define PHONG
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
}`,vs=`#define PHONG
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
}`,Ds=`#define STANDARD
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
}`,bs=`#define STANDARD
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
}`,Rs=`#define TOON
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
}`,Ts=`#define TOON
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
}`,Fs=`uniform float size;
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
}`,Ns=`uniform vec3 diffuse;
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
}`,Us=`#include <common>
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
}`,Ps=`uniform vec3 color;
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
}`,Ls=`uniform float rotation;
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
}`,Os=`uniform vec3 diffuse;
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
}`,Q={alphahash_fragment:on,alphahash_pars_fragment:an,alphamap_fragment:cn,alphamap_pars_fragment:hn,alphatest_fragment:ln,alphatest_pars_fragment:un,aomap_fragment:gn,aomap_pars_fragment:fn,batching_pars_vertex:dn,batching_vertex:pn,begin_vertex:In,beginnormal_vertex:mn,bsdfs:En,iridescence_fragment:Cn,bumpmap_pars_fragment:Bn,clipping_planes_fragment:yn,clipping_planes_pars_fragment:Mn,clipping_planes_pars_vertex:xn,clipping_planes_vertex:_n,color_fragment:Sn,color_pars_fragment:Qn,color_pars_vertex:wn,color_vertex:vn,common:Dn,cube_uv_reflection_fragment:bn,defaultnormal_vertex:Rn,displacementmap_pars_vertex:Tn,displacementmap_vertex:Fn,emissivemap_fragment:Nn,emissivemap_pars_fragment:Un,colorspace_fragment:Pn,colorspace_pars_fragment:Ln,envmap_fragment:On,envmap_common_pars_fragment:Gn,envmap_pars_fragment:kn,envmap_pars_vertex:Hn,envmap_physical_pars_fragment:$n,envmap_vertex:zn,fog_vertex:qn,fog_pars_vertex:Vn,fog_fragment:Wn,fog_pars_fragment:Yn,gradientmap_pars_fragment:Jn,lightmap_pars_fragment:Kn,lights_lambert_fragment:Xn,lights_lambert_pars_fragment:Zn,lights_pars_begin:jn,lights_toon_fragment:tA,lights_toon_pars_fragment:eA,lights_phong_fragment:iA,lights_phong_pars_fragment:nA,lights_physical_fragment:AA,lights_physical_pars_fragment:sA,lights_fragment_begin:rA,lights_fragment_maps:oA,lights_fragment_end:aA,logdepthbuf_fragment:cA,logdepthbuf_pars_fragment:hA,logdepthbuf_pars_vertex:lA,logdepthbuf_vertex:uA,map_fragment:gA,map_pars_fragment:fA,map_particle_fragment:dA,map_particle_pars_fragment:pA,metalnessmap_fragment:IA,metalnessmap_pars_fragment:mA,morphinstance_vertex:EA,morphcolor_vertex:CA,morphnormal_vertex:BA,morphtarget_pars_vertex:yA,morphtarget_vertex:MA,normal_fragment_begin:xA,normal_fragment_maps:_A,normal_pars_fragment:SA,normal_pars_vertex:QA,normal_vertex:wA,normalmap_pars_fragment:vA,clearcoat_normal_fragment_begin:DA,clearcoat_normal_fragment_maps:bA,clearcoat_pars_fragment:RA,iridescence_pars_fragment:TA,opaque_fragment:FA,packing:NA,premultiplied_alpha_fragment:UA,project_vertex:PA,dithering_fragment:LA,dithering_pars_fragment:OA,roughnessmap_fragment:GA,roughnessmap_pars_fragment:kA,shadowmap_pars_fragment:HA,shadowmap_pars_vertex:zA,shadowmap_vertex:qA,shadowmask_pars_fragment:VA,skinbase_vertex:WA,skinning_pars_vertex:YA,skinning_vertex:JA,skinnormal_vertex:KA,specularmap_fragment:XA,specularmap_pars_fragment:ZA,tonemapping_fragment:jA,tonemapping_pars_fragment:$A,transmission_fragment:ts,transmission_pars_fragment:es,uv_pars_fragment:is,uv_pars_vertex:ns,uv_vertex:As,worldpos_vertex:ss,background_vert:rs,background_frag:os,backgroundCube_vert:as,backgroundCube_frag:cs,cube_vert:hs,cube_frag:ls,depth_vert:us,depth_frag:gs,distanceRGBA_vert:fs,distanceRGBA_frag:ds,equirect_vert:ps,equirect_frag:Is,linedashed_vert:ms,linedashed_frag:Es,meshbasic_vert:Cs,meshbasic_frag:Bs,meshlambert_vert:ys,meshlambert_frag:Ms,meshmatcap_vert:xs,meshmatcap_frag:_s,meshnormal_vert:Ss,meshnormal_frag:Qs,meshphong_vert:ws,meshphong_frag:vs,meshphysical_vert:Ds,meshphysical_frag:bs,meshtoon_vert:Rs,meshtoon_frag:Ts,points_vert:Fs,points_frag:Ns,shadow_vert:Us,shadow_frag:Ps,sprite_vert:Ls,sprite_frag:Os},E={common:{diffuse:{value:new k(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new _},alphaMap:{value:null},alphaMapTransform:{value:new _},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new _}},envmap:{envMap:{value:null},envMapRotation:{value:new _},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new _}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new _}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new _},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new _},normalScale:{value:new it(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new _},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new _}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new _}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new _}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new k(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new k(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new _},alphaTest:{value:0},uvTransform:{value:new _}},sprite:{diffuse:{value:new k(16777215)},opacity:{value:1},center:{value:new it(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new _},alphaMap:{value:null},alphaMapTransform:{value:new _},alphaTest:{value:0}}},yi={basic:{uniforms:Y([E.common,E.specularmap,E.envmap,E.aomap,E.lightmap,E.fog]),vertexShader:Q.meshbasic_vert,fragmentShader:Q.meshbasic_frag},lambert:{uniforms:Y([E.common,E.specularmap,E.envmap,E.aomap,E.lightmap,E.emissivemap,E.bumpmap,E.normalmap,E.displacementmap,E.fog,E.lights,{emissive:{value:new k(0)}}]),vertexShader:Q.meshlambert_vert,fragmentShader:Q.meshlambert_frag},phong:{uniforms:Y([E.common,E.specularmap,E.envmap,E.aomap,E.lightmap,E.emissivemap,E.bumpmap,E.normalmap,E.displacementmap,E.fog,E.lights,{emissive:{value:new k(0)},specular:{value:new k(1118481)},shininess:{value:30}}]),vertexShader:Q.meshphong_vert,fragmentShader:Q.meshphong_frag},standard:{uniforms:Y([E.common,E.envmap,E.aomap,E.lightmap,E.emissivemap,E.bumpmap,E.normalmap,E.displacementmap,E.roughnessmap,E.metalnessmap,E.fog,E.lights,{emissive:{value:new k(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Q.meshphysical_vert,fragmentShader:Q.meshphysical_frag},toon:{uniforms:Y([E.common,E.aomap,E.lightmap,E.emissivemap,E.bumpmap,E.normalmap,E.displacementmap,E.gradientmap,E.fog,E.lights,{emissive:{value:new k(0)}}]),vertexShader:Q.meshtoon_vert,fragmentShader:Q.meshtoon_frag},matcap:{uniforms:Y([E.common,E.bumpmap,E.normalmap,E.displacementmap,E.fog,{matcap:{value:null}}]),vertexShader:Q.meshmatcap_vert,fragmentShader:Q.meshmatcap_frag},points:{uniforms:Y([E.points,E.fog]),vertexShader:Q.points_vert,fragmentShader:Q.points_frag},dashed:{uniforms:Y([E.common,E.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Q.linedashed_vert,fragmentShader:Q.linedashed_frag},depth:{uniforms:Y([E.common,E.displacementmap]),vertexShader:Q.depth_vert,fragmentShader:Q.depth_frag},normal:{uniforms:Y([E.common,E.bumpmap,E.normalmap,E.displacementmap,{opacity:{value:1}}]),vertexShader:Q.meshnormal_vert,fragmentShader:Q.meshnormal_frag},sprite:{uniforms:Y([E.sprite,E.fog]),vertexShader:Q.sprite_vert,fragmentShader:Q.sprite_frag},background:{uniforms:{uvTransform:{value:new _},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Q.background_vert,fragmentShader:Q.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new _}},vertexShader:Q.backgroundCube_vert,fragmentShader:Q.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Q.cube_vert,fragmentShader:Q.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Q.equirect_vert,fragmentShader:Q.equirect_frag},distanceRGBA:{uniforms:Y([E.common,E.displacementmap,{referencePosition:{value:new x},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Q.distanceRGBA_vert,fragmentShader:Q.distanceRGBA_frag},shadow:{uniforms:Y([E.lights,E.fog,{color:{value:new k(0)},opacity:{value:1}}]),vertexShader:Q.shadow_vert,fragmentShader:Q.shadow_frag}};yi.physical={uniforms:Y([yi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new _},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new _},clearcoatNormalScale:{value:new it(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new _},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new _},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new _},sheen:{value:0},sheenColor:{value:new k(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new _},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new _},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new _},transmissionSamplerSize:{value:new it},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new _},attenuationDistance:{value:0},attenuationColor:{value:new k(0)},specularColor:{value:new k(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new _},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new _},anisotropyVector:{value:new it},anisotropyMap:{value:null},anisotropyMapTransform:{value:new _}}]),vertexShader:Q.meshphysical_vert,fragmentShader:Q.meshphysical_frag};var ft=(1+Math.sqrt(5))/2,xt=1/ft,fc=[new x(-ft,xt,0),new x(ft,xt,0),new x(-xt,0,ft),new x(xt,0,ft),new x(0,ft,-xt),new x(0,ft,xt),new x(-1,1,-1),new x(1,1,-1),new x(-1,1,1),new x(1,1,1)];var dc=new Float32Array(16),pc=new Float32Array(9),Ic=new Float32Array(4);var mc={[Fe]:Ne,[Ue]:Ge,[Le]:ke,[Pe]:Oe,[Ne]:Fe,[Ge]:Ue,[ke]:Le,[Oe]:Pe};var Mi="AGFzbQEAAAABxwIcYAN/f38AYAJ/fwBgBn9/f39/fwBgAX8Bf2ADf39/AX9gB39/f39/f38AYAh/f39/f39/fwBgBH9/f38AYAZ/f39/f38BfWAFf39/f38AYAt/f39/f39/f39/fwBgCn9/f39/fH9/f38Bf2AGf39/fHx8AX9gBn9/f3x/fAF/YA1/f39/f39/f3x/f39/AX9gBn9/f39/fAF/YAh/f39/f31/fwF/YAl/f39/f31/f38BfWAHf39/f39/fwF/YAd/f31/f39/AX9gCn9/f39/fX19f38AYA1/f39/f39/f31/f39/AX9gEn9/f39/f39/fX19fX9/f39/fwF/YAZ/f39/f38Bf2AKf39/f319fX19fwF/YAl/f39/f31/f38Bf2APf39/f39/f39/fX9/f39/AX9gD39/f399fX1/f319fX19fwACEgEDZW52Bm1lbW9yeQIBBICAAQMuLQEEAAoLDAENDgAFBg8ABAAFAgADAwcQCBECEhMBAwkICQIUFRYGABcHGBkaGwYWA38BQYCAEAt/AEGAgBALfwBBgIAQCwffBCsPX19zdGFja19wb2ludGVyAwAJaW50ZWdyYXRlAAMEbWVzaAAEEnZveGVsX29ic2VydmVfZnJlZQAFFXZveGVsX29ic2VydmVfc3VyZmFjZQAGCnZveGVsX21pc3MABwV2b3RlcwAIBnBvaW50cwAJDGRldGFpbF9maWVsZAAKDHJlbmRlcl9kZXB0aAALCW12c19zcGxhdAAMCXZpc19zY2FsZQANCnZpc2liaWxpdHkADgtzbmFwX3BsYW5lcwAPDGZyYW1lX3BvaW50cwAQDGZyYW1lX3Ntb290aAARD2ZyYW1lX2luY2lkZW5jZQASDGZyYW1lX2Jsb2NrcwATC2ZyYW1lX3Zpc2l0ABQLYWxpZ25fY2hlY2sAFQ1wcm9tcHRfcG9pbnRzABYMbWVyZ2VfdHJhY2tzABcJcGFydF9zZWVkABgNYWxpZ25fb3V0bGluZQAZC2Ryb3Bfc3RyYXlzABoLY2xvc2VfaG9sZXMAGwxvcGVuX3JlZ2lvbnMAHRBvdXRsaW5lX2Rpc3RhbmNlAB4Oc2xpY2VfZGlzdGFuY2UAHwtoYWx2ZV9maWVsZAAgDXNtb290aF9sZXZlbHMAIQxob2xsb3dfZmllbGQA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AkAgAyAKQQN0aisDACIqIAMgCkEBayIHQQN0aisDACIoY0UEQCAoISkgCiEGICohKAwBC0EBIQAgKiEpIAchBiAKIQcLIAAgAyAQQQN0aisDACIqIChjIhFqICogKCARGyApYyIVaiEMIAlBAXIhDQJAIAMgCUEDdGorAwAiKiADIAlBAWsiAEEDdGorAwAiKGNFBEAgKCEpIAkhBCAqISgMAQsgDEEBaiEMICohKSAAIQQgCSEACyAQIAYgERshECANIAQgAyANQQN0aisDACIqIChjIgYbIREgKiAoIAYbICljIg0gBiAMamohBCABQQFqIRMCQCADIAFBA3RqKwMAIiogAyABQQFrIgZBA3RqKwMAIihjRQRAICghKSABIQwgBiEBICohKAwBCyAEQQFqIQQgKiEpIAYhDAsgByAQIBUbIQYgACARIA0bIQAgBCADIBNBA3RqKwMAIiogKGMiB2ohBCAqICggBxsgKWNFBEAgEyAMIAcbIQEMAgsgBEEBaiEEDAELIAMgBSALEAIMCAsCQCADIABBA3RqKwMAIiogAyAGQQN0aisDACIoY0UEQCAoISkgACEHIAYhACAqISgMAQsgBEEBaiEEICohKSAGIQcLAkAgKSADIAFBA3RqKwMAIiogKCAoICpkIgYbZEUEQCABIAcgBhshAAwBCyAEIAZqQQtJDQAgBUEBdiINQf7///8HcSADIAVBA3QiDGpBEGshASAJIQYgAyEEA0AgBCAB/QADACAE/QADACIx/Q0ICQoLDA0ODwABAgMEBQYH/QsDACABIDEgMf0NCAkKCwwNDg8AAQIDBAUGB/0LAwAgBEEQaiEEIAFBEGshASAGQQJrIgYNAAsgDUcEQCANIAlrIQYgAyAKQQR0IgdqIQEgAyAMIAdrakEIayEEA0AgASsDACEpIAEgBCkDADcDACAEICk5AwAgBEEIayEEIAFBCGohASAGQQFrIgYNAAsLIAUgAEF/c2ohAAsgDkUEQEEAIQ4MAwsgACAFTw0BIAMgAEEDdGoiASsDACIpIA4rAwBkDQIgAykDACEwIAMgKTkDACABIDA3AwAgA0EIaiEHIAVBAWshBCADKwMAIShBACEGA0ACQCAEIAZNDQAgByAGQQN0aiEBA0AgKCABKwMAYw0BIAFBCGohASAEIAZBAWoiBkcNAAsgBCEGCyAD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aiEEIAJBBGohAiADQQFrIgMNAAsgASgChAEgASgCgAEgASgCfCABKAJ4IAEoAnQgASgCcCABKAJsIAEoAmggASgCZCABKAJgIAEoAlwgASgCWCABKAJUIAEoAlAgASgCTCABKAJIIAEoAkQgASgCQCABKAI8IAEoAjggASgCNCABKAIwIAEoAiwgASgCKCABKAIkIAEoAiAgASgCHCABKAIYIAEoAhQgASgCECABKAIMIAEoAgggASgCBCABKAIAampqampqampqampqampqampqampqampqampqampqampqIQILAkAgASgC/AEgASgC+AEgASgC9AEgASgC8AEgASgC7AEgASgC6AEgASgC5AEgASgC4AEgASgC3AEgASgC2AEgASgC1AEgASgC0AEgASgCzAEgASgCyAEgASgCxAEgASgCwAEgASgCvAEgASgCuAEgASgCtAEgASgCsAEgASgCrAEgASgCqAEgASgCpAEgASgCoAEgASgCnAEgASgCmAEgASgClAEgASgCkAEgASgCjAEgASgCiAEgAmpqampqampqampqampqampqampqampqampqampqaiIGRQ0AIAEoAvwDIAEoAvgDIAEoAvQDIAEoAvADIAEoAuwDIAEoAugDIAEoAuQDIAEoAuADIAEoAtwDIAEoAtgDIAEoAtQDIAEoAtADIAEoAswDIAEoAsgDIAEoAsQDIAEoAsADIAEoArwDIAEoArgDIAEoArQDIAEoArADIAEoAqwDIAEoAqgDIAEoAqQDIAEoAqADIAEoApwDIAEoApgDIAEoApQDIAEoApADIAEoAowDIAEoAogDIAEoAoQDIAEoAoADIAEoAvwCIAEoAvgCIAEoAvQCIAEoAvACIAEoAuwCIAEoAugCIAEoAuQCIAEoAuACIAEoAtwCIAEoAtgCIAEoAtQCIAEoAtACIAEoAswCIAEoAsgCIAEoAsQCIAEoAsACIAEoArwCIAEoArgCIAEoArQCIAEoArACIAEoAqwCIAEoAqgCIAEoAqQCIAEoAqACIAEoApwCIAEoApgCIAEoApQCIAEoApACIAEoAowCIAEoAogCIAEoAoQCIAEoAoACampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqampqIgRFDQAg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BSAwITIgNkECdCIGIDNqKAIAITACQCBHIDZ2QQFxRQ0AIAYgP2ooAgAiSEEDdSEHIAYgQWooAgAiSUEDdSEvAkACfwJAIDFFDQAgLyA3Rw0AIAcgOEcNACAFDAELIAdBn4GdCWwgL0Hd6JsjbHMiBkEMdiAGc0H/H3EiLkECdCAPaiEGAkACQANAIAYoAgAiPgRAIC8gPkEDdCAOaiIGQQhrKAIARgRAIAZBBGsoAgAgB0YNAwsgLkEBakH/H3EiLkECdCAPaiEGDAELCyAFIBEiLkYNBCAGIAVBAWoiBjYCACAFQQN0IA5qIi4gLzYCACAuQQRqIAc2AgAgBUEIdCAQaiIxQQBBgAL8CwAgBiEFDAELIEMgPkEIdGohMQsgMUUNASAvITcgByE4IAULIS4gMSBIQQN0QThxIElBB3FyQQJ0aiIFKAIAIQdB////ByEGIAUgMiAwIDAgMkgbIDIgMCAwIDJKGyIvayIyQRZNBH9CAiAyrYZCAX0gL0EYcK2GIkpCGIggSoSnQf///wdxBUH///8HCyAHcjYCAAwBC0EAITEgByE4IC8hNyAFIS4LIDZBAWoiNiA9Rw0ACwsgRg0AIBIgG/3lASESIBT9GwMhMAwBCwsgNSA6SQ0CDAELIDUgOkkNAQsLIDRBAmoiNCA5SQ0ACwwBCwNAIDRBAmoiNCA5SQ0ACwsgLgvxCAIKfw17IANBA2oiD0ECdiENAkAgD0EESQ0AIA1BA3EhCiANQQFrQQNPBEAgDUH8////A3EhDgNAIAcgCGoiC/0MgQAAAIEAAACBAAAAgQAAAP0LAAAgBiAIaiIM/Qz//////////////////////QsAACALQRBq/QyBAAAAgQAAAIEAAACBAAAA/QsAACAMQRBq/Qz//////////////////////QsAACALQSBq/QyBAAAAgQAAAIEAAACBAAAA/QsAACAMQSBq/Qz//////////////////////QsAACALQTBq/QyBAAAAgQAAAIEAAACBAAAA/QsAACAMQTBq/Qz//////////////////////QsAACAIQUBrIQggDiAJQQRqIglHDQALCyAKRQ0AIAcgCUEEdCIJaiEIIAYgCWohCQNAIAj9DIEAAACBAAAAgQAAAIEAAAD9CwAAIAn9DP/////////////////////9CwAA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";var Gs=16384,xi=262144,_i=new Map;function ks(l){let t=_i.get(l);if(t)return t;let e=atob(Mi),i=new Uint8Array(e.length);for(let n=0;n<e.length;n++)i[n]=e.charCodeAt(n);return l&&Hs(i),t=new WebAssembly.Module(i),_i.set(l,t),t}function Hs(l){let t=e=>{let i=0,n=0,A;do A=l[e++],i+=(A&127)*2**n,n+=7;while(A&128);return[i,e]};for(let e=8;e<l.length;){let i=l[e],[n,A]=t(e+1);if(i===2){let[s,r]=t(A);for(let a=0;a<s;a++){let[o,c]=t(r);r=c+o;let[h,g]=t(r);r=g+h;let u=l[r++];if(u===2){if(l[r]!==1)throw new Error("kernels: unexpected memory limits "+l[r]);l[r]=3;return}if(u===0)r=t(r)[1];else if(u===1){r++;let f=l[r++];r=t(r)[1],f&1&&(r=t(r)[1])}else u===3&&(r+=2)}}e=A+n}throw new Error("kernels: no memory import")}function zs(l,t){return new WebAssembly.Instance(ks(t),{env:{memory:l}}).exports}var Si,We=0;var qs=()=>typeof SharedArrayBuffer=="function"&&globalThis.crossOriginIsolated!==!1,Qi=0,jt=1,Gt=2,wi=3,Zt=16,Vs=1,Ws=2,Ys=3,Js=4,Ks=5,Xs=6,Zs=7,js=8,Je=9,$s=10,tr=11,er=12,Ye=32,_t=class{kernels;memory;shared;threads;top;scratch=new Map;copies=new WeakMap;control=0;generation=0;onGrow;constructor(t=!0){if(this.shared=t&&!!Si&&We>0&&qs(),this.memory=new WebAssembly.Memory({initial:32,maximum:Gs,...this.shared?{shared:!0}:{}}),this.kernels=zs(this.memory,this.shared),this.top=this.kernels.__heap_base.value,this.threads=1,this.shared){this.control=this.alloc(Zt*4+Ye*8);for(let e=0;e<We;e++){let i=this.alloc(xi);Si().postMessage({memory:this.memory,control:this.control,stack:i+xi,scratch:this.alloc(ir)})}this.threads=1+We}}get buffer(){return this.memory.buffer}alloc(t){let e=this.top+63&-64,i=e+t,n=this.buffer.byteLength;if(i>n){let A=Math.ceil((Math.max(i,n*1.5)-n)/65536);this.memory.grow(A),this.onGrow?.()}return this.top=i,e}copy(t){let e=this.copies.get(t);return e===void 0&&(e=this.alloc(t.byteLength),new Float32Array(this.buffer,e,t.length).set(t),this.copies.set(t,e)),e}space(t,e){let i=this.scratch.get(t);if(i&&i.bytes>=e)return i.ptr;i&&(e=Math.max(e,Math.ceil(i.bytes*1.5)));let n=this.alloc(e);return this.scratch.set(t,{ptr:n,bytes:e}),n}parallel(t,e,i,n=0){if(!this.shared){for(let r=0;r<i;r++)vi(this.kernels,this.buffer,t,e,r,void 0);return}let A=new Int32Array(this.buffer,this.control,Zt),s=this.generation=this.generation+1&4095;for(Atomics.store(A,jt,s<<20|1048575),new Float64Array(this.buffer,this.control+Zt*4,Ye).set(e),Atomics.store(A,Gt,0),Atomics.store(A,wi,n),Atomics.store(A,jt,s<<20),Atomics.store(A,Qi,s|t<<12),Atomics.notify(A,Qi),nr(this.kernels,this.memory,A,this.control,s,t,void 0);;){let r=Atomics.load(A,Gt);if(r>=i)break;Atomics.wait(A,Gt,r,50)}}},ir=512*5*3*5*4;function nr(l,t,e,i,n,A,s){let r=Array.from(new Float64Array(t.buffer,i+Zt*4,Ye)),a=r[0];for(;;){let o=Atomics.load(e,jt);if(o>>>20!==n||(o&1048575)>=a)return;Atomics.compareExchange(e,jt,o,o+1)===o&&(vi(l,t.buffer,A,r,o&1048575,s,e),Atomics.add(e,Gt,1),Atomics.notify(e,Gt))}}function vi(l,t,e,i,n,A,s){if(e===Vs){let[,r,a,o,c,h,g,u,f,d,m,p,S]=i,v=n*S,M=Math.min(S,m-v);M>0&&l.integrate(r,a,o,c,h,g,u,f,d+20*v,M,p+v)}else if(e===Ws){let[,r,a,o,c,h,g,u,f,d,m,p,S]=i;l.votes(r,a,o,c,h,g,u,f,d,m,p,n*S,(n+1)*S)}else if(e===Ks){let[,r,a,o,c,h,g,u]=i;l.render_depth(r,a,o,c,h,g,n*u,Math.min(h,(n+1)*u))}else if(e===Xs){let[,r,a,o]=i;l.vis_scale(r,n,a+o*n)}else if(e===Je){let[,r,a,o,c,h,g,u]=i;l.frame_points(r,a,o,c,h,n*u,Math.min(g,(n+1)*u))}else if(e===$s){let[,r,a,o,c,h]=i;l.frame_smooth(r,a,o,c,n*h,Math.min(c,(n+1)*h))}else if(e===tr){let[,r,a,o]=i;l.frame_incidence(r,n*o,Math.min(a,(n+1)*o))}else if(e===er){let[,r,a,o,c]=i;l.align_check(r,n*o,Math.min(a,(n+1)*o),c+64*n)}else if(e===js){let[,r,a]=i;l.snap_planes(r,n*a,(n+1)*a)}else if(e===Zs){let[,r,a,o]=i;new Uint32Array(t,o+64*n,1)[0]=l.visibility(r,n*a,(n+1)*a)}else if(e===Js){let[,r,a,o,c,h]=i;l.detail_field(r,a,o,c,h,n,n+1)}else if(e===Ys){let[,r,a,o,c,h,g,u,f,d,m]=i,p=a+44*n,S=new Int32Array(t,p+32,3),v=A??g,M=A!==void 0?A+512*5*3*3*4:u,I=l.mesh(r,p,S[0],S[1],S[2],o,c,h,v,M),B=new Int32Array(t,f+8*n,2);if(!s){B[0]=-1,B[1]=I;return}let C=I*4+I/3*2*4,y=Atomics.add(s,wi,C);if(y+C>d+m){B[0]=-2,B[1]=I;return}let w=new Uint8Array(t);w.copyWithin(y,v,v+I*4),w.copyWithin(y+I*4,M,M+I/3*2*4),B[0]=y,B[1]=I}}var Ar,Ke=()=>Ar??=new _t(!1);function Di(l,t){let e=Ke(),i=l.length,n=t.length,A=4*Math.ceil(n/4),s=e.space("mine",16*i),r=e.space("theirs",16*A),a=e.space("to",4*i),o=e.space("first",4*i),c=e.space("from",4*A),h=e.space("low",4*A),g=new Uint32Array(e.buffer),u=(f,d)=>new Int32Array(e.buffer,f,d);for(let f=0;f<i;f++)for(let d=0;d<4;d++)g[s/4+4*f+d]=l[f].code[d];for(let f=0;f<n;f++)for(let d=0;d<4;d++)g[r/4+d*A+f]=t[f].code[d];return e.kernels.alike(s,i,r,n,a,o,c,h),{to:u(a,i),first:u(o,i),from:u(c,n)}}var sr,$t=class{f;toCamera;toWorld;invProjection;toViewUV;origin;constructor(t){this.f=t,this.toWorld=new W().fromArray(t.pose),this.toCamera=this.toWorld.clone().invert(),this.invProjection=new W().fromArray(t.projection).invert(),this.toViewUV=new W().fromArray(t.uv).invert(),this.origin=new x().setFromMatrixPosition(this.toWorld)}cached=[];points(t=this.f.depth){let e=this.cached.find(h=>h.depth===t);if(e)return e.points;let i=sr??=new _t(!1),n=t.length,A=i.space("view",400),s=i.space("depth",n*4),r=i.space("points",n*24),a=i.buffer,o=new Float64Array(a,A,50);o.set(this.toViewUV.elements,0),o.set(this.invProjection.elements,16),o.set(this.toWorld.elements,32),o[48]=this.f.width,o[49]=this.f.height,new Float32Array(a,s,n).set(t),i.kernels.points(A,s,r);let c=new Float64Array(i.buffer,r,n*3).slice();return this.cached.unshift({depth:t,points:c}),this.cached.length>3&&this.cached.pop(),c}pointsInto(t,e,i,n,A){let s=this.f.width*this.f.height,r=t.space("points-record",400),a=new Float64Array(t.buffer,r,50);a[0]=this.f.width,a[1]=this.f.height,a.set(this.toViewUV.elements,2),a.set(this.invProjection.elements,18),a.set(this.toWorld.elements,34);let o=Math.ceil(s/t.threads/16)*16,c=Math.ceil(s/o);t.parallel(Je,[c,r,e,i,n,A,s,o],c)}point(t,e,i,n=new x){let A=this.toViewUV.elements,s=this.invProjection.elements,r=this.toWorld.elements,a=(t+.5)/this.f.width,o=(e+.5)/this.f.height,c=1/(A[3]*a+A[7]*o+A[11]*0+A[15]),h=2*((A[0]*a+A[4]*o+A[8]*0+A[12])*c)-1,g=1-2*((A[1]*a+A[5]*o+A[9]*0+A[13])*c);c=1/(s[3]*h+s[7]*g+s[11]*0+s[15]);let u=(s[0]*h+s[4]*g+s[8]*0+s[12])*c,f=(s[1]*h+s[5]*g+s[9]*0+s[13])*c,d=(s[2]*h+s[6]*g+s[10]*0+s[14])*c,m=-i/d;return u*=m,f*=m,d*=m,c=1/(r[3]*u+r[7]*f+r[11]*d+r[15]),n.set((r[0]*u+r[4]*f+r[8]*d+r[12])*c,(r[1]*u+r[5]*f+r[9]*d+r[13])*c,(r[2]*u+r[6]*f+r[10]*d+r[14])*c)}pixel(t,e,i){let{projection:n,uv:A,width:s,height:r}=this.f,a=.5*(1+(n[0]*t+n[4]*e)/-i-n[8]),o=.5*(1-(n[1]*t+n[5]*e)/-i+n[9]),c=(a*A[0]+o*A[4]+A[12])*s,h=(a*A[1]+o*A[5]+A[13])*r;return c>=0&&h>=0&&c<s&&h<r?Math.floor(h)*s+Math.floor(c):-1}center(){let t=this.pixel(0,0,-1);return t<0?0:this.f.depth[t]}};var rr=20,Xe=8,bi=9,wc=Xe/rr,vc=Xe*Xe*bi;function te(l,t){let e=Math.cos(l.yaw),i=Math.sin(l.yaw);return{x:l.x+e*t.x+i*t.z,y:l.y+t.y,z:l.z-i*t.x+e*t.z}}function ee(l){return Math.atan2(Math.sin(l),Math.cos(l))}var ar={crawler:{radius:.097,offset:.074,height:.192,track:.108,tire:.075,climbs:!0,pace:[.72,1.55,-.55]},robot:{radius:.064,offset:0,height:.105,track:.037,tire:0,climbs:!1,pace:[.85,.85,-.85]},bike:{radius:.055,offset:.105,height:.11,track:.026,tire:.062,climbs:!1,pace:[1,1.75,-.4]},tank:{radius:.1,offset:.06,height:.19,track:.098,tire:.03,climbs:!0,pace:[.6,1.15,-.5]},train:{radius:.055,offset:.085,height:.11,track:.036,tire:.03,climbs:!1,pace:[.6,1.05,-.32]}},cr=Object.keys(ar);var Fc=(.32**2+.21**2)/12;var kt=.005,Ze=l=>Math.max(-32767,Math.min(32767,Math.round(l/kt)));function Ri(l){return[Ze(l.x),Ze(l.y),Ze(l.z)]}var Ti=.25,Qt=4,hr=.008,lr=.07;function Ni(l,t){let e=1/(hr*l+.008)**2,i=1/(lr*l)**2-e;return Float64Array.of(e+i*t.x*t.x,e+i*t.y*t.y,e+i*t.z*t.z,i*t.x*t.y,i*t.x*t.z,i*t.y*t.z)}function ne(l,t=new Float64Array(6)){let[e,i,n,A,s,r]=[l[0],l[1],l[2],l[3],l[4],l[5]],a=i*n-r*r,o=s*r-A*n,c=A*r-i*s,h=1/(e*a+A*o+s*c);return t[0]=a*h,t[1]=(e*n-s*s)*h,t[2]=(e*i-A*A)*h,t[3]=o*h,t[4]=c*h,t[5]=(A*s-e*r)*h,t}var je=(()=>{let l=20261223,t=()=>(l=Math.imul(l,48271)%2147483647,(l+2147483647)%2147483647/2147483647),e=()=>Math.max(-.46,Math.min(.46,.2*Math.sqrt(-2*Math.log(t()+1e-9))*Math.cos(2*Math.PI*t())));return Float32Array.from({length:Qt*32*4},e)})(),Ht=new x,Ae=new x,ie=new x,Fi=new W;function Ui(l,t,e,i,n,A=320){let s=Ke(),r=10,a=Math.floor((t-8)/r)*Math.floor((e-8)/r),o=s.space("rgba",4*t*e),c=s.space("gray",t*e),h=s.space("sums",4*(t+1)*(e+1)),g=s.space("scores",28*t+64),u=s.space("corners",8*a),f=s.space("pattern",4*je.length),d=s.space("code",4*Qt);new Uint8Array(s.buffer,o,4*t*e).set(l),new Float32Array(s.buffer,f,je.length).set(je),s.kernels.look_gray(o,t*e,c),s.kernels.look_sums(c,t,e,h);let m=s.kernels.look_corners(c,t,e,r,g,u),p=new Uint32Array(s.buffer,u,2*m),S=new Float32Array(s.buffer,u,2*m),v=Array.from({length:m},(D,b)=>({x:p[2*b]%t,y:Math.floor(p[2*b]/t),score:S[2*b+1]})).sort((D,b)=>b.score-D.score),M=new $t(i),I=[],B=i.projection,C=i.uv,{depth:y,width:w,height:P}=i;Fi.copy(M.toWorld).invert(),ie.set(0,-1,0).transformDirection(Fi);for(let{x:D,y:b}of v){if(I.length>=A)break;let N=(D+.5)/t,O=(b+.5)/e,T=Math.floor((C[0]*N+C[4]*O+C[12])*w),G=Math.floor((C[1]*N+C[5]*O+C[13])*P);if(T<1||G<1||T>=w-1||G>=P-1)continue;let U=y[G*w+T];if(!(U>.3&&U<4.5))continue;let J=U,q=U;for(let Tt of[-1,1,-w,w]){let L=y[G*w+T+Tt];L>0&&(J=Math.min(J,L),q=Math.max(q,L))}if(q-J>.12*U)continue;let V=(2*N-1+B[8])*U/B[0],K=(1-2*O+B[9])*U/B[5],Z=-U,nt=V+.05*ie.x,vt=K+.05*ie.y,ht=Z+.05*ie.z,dt=((B[0]*nt+B[8]*ht)/-ht+1)/2*t-D-.5,Dt=(1-(B[5]*vt+B[9]*ht)/-ht)/2*e-b-.5,bt=Math.hypot(dt,Dt),lt=Ti*B[0]*t/2/U;if(bt<.15*lt*.05/Ti||lt<10||(dt*=lt/bt,Dt*=lt/bt,!s.kernels.look_code(h,t,e,f,D,b,dt,Dt,.04*lt,d)))continue;let At=new Uint32Array(s.buffer,d,Qt).slice();Ht.set(V,K,Z).applyMatrix4(M.toWorld);let Rt=Ae.subVectors(Ht,M.origin).length();I.push({x:Ht.x,y:Ht.y,z:Ht.z,sure:Ni(Rt,Ae.divideScalar(Rt)),code:At,hits:1,at:n})}return I}function ur(l){return l-=l>>>1&1431655765,l=(l&858993459)+(l>>>2&858993459),Math.imul(l+(l>>>4)&252645135,16843009)>>>24}function gr(l,t,e=128){let i=0;for(let n=0;n<Qt&&i<e;n++)i+=ur(l[n]^t[n]);return i}var fr=22,wt=class{list=[];cells=new Map;most;constructor(t=2500){this.most=t}key(t,e,i){return Math.floor(t/.15)*73856093^Math.floor(e/.15)*19349663^Math.floor(i/.15)*83492791|0}near(t){let e=[];for(let i=-1;i<2;i++)for(let n=-1;n<2;n++)for(let A=-1;A<2;A++){let s=this.cells.get(this.key(t.x+.15*i,t.y+.15*n,t.z+.15*A));s&&e.push(...s)}return e}since(t){if(!this.list.some(i=>i.at<t))return;let e=this.list.filter(i=>i.at>=t);this.list=[],this.cells.clear();for(let i of e)this.put(i)}add(t){for(let e of t){let i,n=fr;for(let d of this.near(e)){if(Math.hypot(d.x-e.x,d.y-e.y,d.z-e.z)>.15)continue;let m=gr(d.code,e.code,n);m<n&&(n=m,i=d)}if(!i){this.put(e);continue}let A=i.sure,s=e.sure,r=e.x-i.x,a=e.y-i.y,o=e.z-i.z,c=s[0]*r+s[3]*a+s[4]*o,h=s[3]*r+s[1]*a+s[5]*o,g=s[4]*r+s[5]*a+s[2]*o;for(let d=0;d<6;d++)A[d]+=s[d];let u=ne(A);this.take(i),i.x+=u[0]*c+u[3]*h+u[4]*g,i.y+=u[3]*c+u[1]*h+u[5]*g,i.z+=u[4]*c+u[5]*h+u[2]*g;let f=Math.max(A[0],A[1],A[2]);if(f>1e4)for(let d=0;d<6;d++)A[d]*=1e4/f;i.hits+=e.hits,i.at=e.at,this.put(i,!1)}if(this.list.length>this.most){this.list.sort((e,i)=>Math.min(3,i.hits)-Math.min(3,e.hits)||i.at-e.at);for(let e of this.list.splice(Math.floor(.9*this.most)))this.take(e)}}put(t,e=!0){let i=this.key(t.x,t.y,t.z),n=this.cells.get(i);n?n.push(t):this.cells.set(i,[t]),e&&this.list.push(t)}take(t){let e=this.key(t.x,t.y,t.z),i=this.cells.get(e);if(!i)return;let n=i.indexOf(t);n>=0&&i.splice(n,1),i.length||this.cells.delete(e)}},St=3+2*Qt;function Pi(l){let t=new Int16Array(l.length*St);return l.forEach((e,i)=>{t.set(Ri(e),i*St),t.set(new Int16Array(e.code.buffer,e.code.byteOffset,2*Qt),i*St+3)}),t}function Li(l,t,e){let i=[];for(let n=0;n+St<=l.length;n+=St){let A=l[n]*kt,s=l[n+1]*kt,r=l[n+2]*kt,a=Ae.set(A-t.x,s-t.y,r-t.z).length();a>.2&&a<8&&i.push({x:A,y:s,z:r,sure:Ni(a,Ae.divideScalar(a)),code:new Uint32Array(Int16Array.from(l.subarray(n+3,n+St)).buffer),hits:1,at:e})}return i}function dr(l,t,e=new Float64Array(6)){let i=Math.cos(t),n=Math.sin(t),[A,s,r,a,o,c]=[l[0],l[1],l[2],l[3],l[4],l[5]];return e[0]=i*i*A+2*i*n*o+n*n*r,e[1]=s,e[2]=n*n*A-2*i*n*o+i*i*r,e[3]=i*a+n*c,e[4]=(i*i-n*n)*o+i*n*(r-A),e[5]=i*c-n*a,e}function pr(l,t){for(let e=0;e<4;e++){if(!(l[5*e]>1e-9))return;for(let i=e+1;i<4;i++){let n=l[4*i+e]/l[5*e];for(let A=e;A<4;A++)l[4*i+A]-=n*l[4*e+A];t[i]-=n*t[e]}}for(let e=3;e>=0;e--){for(let i=e+1;i<4;i++)t[e]-=l[4*e+i]*t[i];t[e]/=l[5*e]}return t}function $e(l,t,e,i=12e3,n=Math.random){let{to:A,first:s,from:r}=Di(l,t),a=[];for(let I=0;I<l.length;I++){let B=t[A[I]],C=l[I];if(!B||r[A[I]]!==I)continue;let y=ne(C.sure),w=ne(B.sure);a.push({a:C,b:B,A:y,B:w,d:s[I],t:Math.max(y[0]+y[2],w[0]+w[2]),k:Math.floor(C.x/.08)*73856093^Math.floor(C.y/.08)*19349663^Math.floor(C.z/.08)*83492791})}let o=a.length;if(o<8)return;a.sort((I,B)=>I.d-B.d);let c=new Set,h=new Float64Array(6),g=new Float64Array(6),u=4e-4,f=(I,B,C,y,w)=>{dr(I.A,w,h);let{B:P}=I;for(let D=0;D<6;D++)h[D]+=P[D]+(D<3?u:0);return ne(h,g),g[0]*B*B+g[1]*C*C+g[2]*y*y+2*(g[3]*B*C+g[4]*B*y+g[5]*C*y)},d=({yaw:I,x:B,y:C,z:y},w)=>{let P=Math.cos(I),D=Math.sin(I);c.clear();for(let b of a){let{a:N,b:O}=b,T=B+P*N.x+D*N.z-O.x,G=C+N.y-O.y,U=y-D*N.x+P*N.z-O.z;T*T+G*G+U*U<.09&&f(b,T,G,U,I)<5&&(c.add(b.k),w?.push(b))}return c.size},m=(I,B,C)=>{let y=Math.cos(I),w=Math.sin(I);return{yaw:I,x:C.x-y*B.x-w*B.z,y:C.y-B.y,z:C.z+w*B.x-y*B.z}},p=[],S=Math.max(8,Math.ceil(o/2)),v=(I,B)=>{let C=te(I,e),y=te(B,e);return Math.hypot(C.x-y.x,C.z-y.z)<.6&&Math.abs(ee(I.yaw-B.yaw))<.45};for(let I=0;I<i;I++){let B=a[Math.floor(n()*S)],C=a[Math.floor(n()*S)],{a:y,b:w}=B,P=C.a,D=C.b,b=P.x-y.x,N=P.z-y.z,O=D.x-w.x,T=D.z-w.z,G=Math.hypot(b,N),U=Math.hypot(O,T),J=Math.min(.5,1.5*(Math.sqrt(B.t)+Math.sqrt(C.t)));if(G<.25||Math.abs(G-U)>J||Math.abs(P.y-y.y-D.y+w.y)>J)continue;let q=m(Math.atan2(N*O-b*T,b*O+N*T),{x:(y.x+P.x)/2,y:(y.y+P.y)/2,z:(y.z+P.z)/2},{x:(w.x+D.x)/2,y:(w.y+D.y)/2,z:(w.z+D.z)/2}),V=d(q);if(V<4||p.length>=6&&V<=p[p.length-1].count)continue;let K=p.findIndex(Z=>v(Z.frame,q));if(K>=0){if(p[K].count>=V)continue;p.splice(K,1)}p.push({frame:q,count:V}),p.sort((Z,nt)=>nt.count-Z.count),i=Math.min(i,Math.max(5e3,40*(o/p[0].count)**2)),p.length>6&&p.pop()}if(!p.length)return;for(let I of p)for(let B=0;B<8;B++){let C=[],y=I.frame;if(d(y,C),C.length<4)break;let w=Math.cos(y.yaw),P=Math.sin(y.yaw),D=new Float64Array(16),b=new Float64Array(4),N=0,O=0;for(let{b:Z}of C)N+=Z.x/C.length,O+=Z.z/C.length;for(let Z of C){let{a:nt,b:vt}=Z,ht=w*nt.x+P*nt.z,dt=w*nt.z-P*nt.x,Dt=y.x+ht-vt.x,bt=y.y+nt.y-vt.y,lt=y.z+dt-vt.z;f(Z,0,0,0,y.yaw);let At=[[y.z+dt-O,0,-(y.x+ht-N)],[1,0,0],[0,1,0],[0,0,1]],Rt=L=>[g[0]*L[0]+g[3]*L[1]+g[4]*L[2],g[3]*L[0]+g[1]*L[1]+g[5]*L[2],g[4]*L[0]+g[5]*L[1]+g[2]*L[2]],Tt=Rt([Dt,bt,lt]);for(let L=0;L<4;L++){let re=Rt(At[L]);b[L]-=At[L][0]*Tt[0]+At[L][1]*Tt[1]+At[L][2]*Tt[2];for(let pt=0;pt<4;pt++)D[4*L+pt]+=re[0]*At[pt][0]+re[1]*At[pt][1]+re[2]*At[pt][2]}}let T=pr(D,b);if(!T)break;let G=Math.cos(T[0]),U=Math.sin(T[0]),J=y.x-N,q=y.z-O,V={yaw:y.yaw+T[0],x:N+G*J+U*q+T[1],y:y.y+T[2],z:O-U*J+G*q+T[3]},K=d(V);if(K<I.count-2)break;I.frame=V,I.count=Math.max(I.count,K)}p.sort((I,B)=>B.count-I.count);let[M]=p;return{frame:{...M.frame,yaw:ee(M.frame.yaw)},count:M.count,other:Math.max(4,p.find(I=>!v(I.frame,M.frame))?.count??0)}}var Ir=12e3,se=class{mine=new wt(6e3);asked=new Map;fresh;do({see:t,ask:e}){if(t){let{pixels:a,w:o,h:c,shot:h,at:g,tell:u,recall:f}=t,d=Ui(a,o,c,h,g),[m,p,S]=[h.pose[12],h.pose[13],h.pose[14]];if(f){let M=this.mine.list.length,I=this.fresh??=new wt(2e3);return I.add(d),{own:M,recalled:M>99&&$e(I.list,this.mine.list,{x:m,y:p,z:S})}}this.fresh=void 0;let v=u?Pi(d):void 0;return this.mine.add(d),{own:this.mine.list.length,marks:v,eye:{x:m,y:p,z:S}}}if(!e)return{};let{data:i,by:n,at:A,eye:s}=e,r=this.asked.get(n);return r||this.asked.set(n,r=new wt(4e3)),r.since(A-Ir),r.add(Li(i,s,A)),{by:n,eye:s,found:$e(r.list,this.mine.list,s)}}};var mr=new se;self.onmessage=({data:l})=>{self.postMessage(mr.do(l))};
/*! Bundled license information:

three/build/three.core.js:
three/build/three.module.js:
  (**
   * @license
   * Copyright 2010-2025 Three.js Authors
   * SPDX-License-Identifier: MIT
   *)
*/
