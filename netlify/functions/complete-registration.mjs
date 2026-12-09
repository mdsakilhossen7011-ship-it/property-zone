import {json,corsOrigin,preflight,readBody,normalizePhone,firebase,sha} from "./_shared.mjs";
export default async (req) => {
 const blocked=preflight(req); if(blocked)return blocked; const origin=corsOrigin(req);
 try {
  const body=await readBody(req),phone=normalizePhone(body?.phone),idToken=String(body?.idToken||""),verificationToken=String(body?.verificationToken||"");
  if(!phone||!idToken||!verificationToken)return json({success:false,message:"ফোন যাচাইয়ের তথ্য অসম্পূর্ণ।"},400,origin);
  const {auth,db}=firebase(),decoded=await auth.verifyIdToken(idToken),key=sha(phone),ref=db.collection("phoneOtpVerifications").doc(key);
  const snap=await ref.get(),v=snap.exists?snap.data():null;
  if(!v||v.phone!==phone||v.tokenHash!==sha(verificationToken)||v.expiresAt<Date.now())return json({success:false,message:"ফোন যাচাইয়ের মেয়াদ শেষ। আবার OTP নিন।"},403,origin);
  try { const existing=await auth.getUserByPhoneNumber(phone); if(existing.uid!==decoded.uid)return json({success:false,message:"এই নম্বর অন্য অ্যাকাউন্টে যুক্ত আছে।"},409,origin); }
  catch(e){if(e.code!=="auth/user-not-found")throw e;}
  const memberRef=db.collection("members").doc(decoded.uid),memberSnap=await memberRef.get();
  const usedCode=String(body?.referralCode||"").trim().toUpperCase();
  if(usedCode&&usedCode!=="PZWYYMWLBZ"){
   const referralSnap=await db.collection("referralCodes").doc(usedCode).get();
   if(!referralSnap.exists||referralSnap.data()?.active!==true)return json({success:false,message:"রেফারেল কোডটি সঠিক নয় বা নিষ্ক্রিয়।"},400,origin);
  }
  await auth.updateUser(decoded.uid,{phoneNumber:phone});
  const now=Timestamp.now(),ownCode=("PZ"+decoded.uid.replace(/[^a-z0-9]/gi,"").slice(0,8)).toUpperCase();
  const existing=memberSnap.exists?memberSnap.data()||{}:{};
  const profile={
   uid:decoded.uid,
   name:String(existing.name||body?.fullName||decoded.name||decoded.email?.split("@")[0]||"Member").trim(),
   email:existing.email||decoded.email||"",
   phoneNumber:phone,
   phoneVerified:true,
   updatedAt:now
  };
  if(!memberSnap.exists||!Object.prototype.hasOwnProperty.call(existing,"status")){
   Object.assign(profile,{
    status:"active",
    accountVerified:true,
    healthScore:typeof existing.healthScore==="number"?existing.healthScore:100,
    referralCode:existing.referralCode||ownCode,
    referredByCode:existing.referredByCode||usedCode,
    createdAt:existing.createdAt||now
   });
  }
  if(body?.username)profile.username=String(body.username).slice(0,40);
  await memberRef.set(profile,{merge:true});
  try{
   const ownCodeRef=db.collection("referralCodes").doc(ownCode),ownCodeSnap=await ownCodeRef.get();
   if(!ownCodeSnap.exists)await ownCodeRef.set({code:ownCode,active:true,createdAt:now});
  }catch(codeError){console.warn("Could not sync the new member referral code:",codeError);}
  await ref.delete();
  return json({success:true,message:"ফোন নম্বর অ্যাকাউন্টে যুক্ত হয়েছে।"},200,origin);
 } catch(e){return json({success:false,message:e.message||"নিবন্ধন সম্পন্ন করা যায়নি।"},e.status||400,origin);}
};
import {Timestamp} from "firebase-admin/firestore";