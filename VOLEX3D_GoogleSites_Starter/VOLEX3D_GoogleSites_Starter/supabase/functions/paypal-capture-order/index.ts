// Supabase Edge Function: paypal-capture-order
// Production launch must also verify the captured amount/currency and persist a paid order.
// This starter returns capture status only; do not deliver paid files until server-side verification is completed.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
serve(async (req)=>{
 if(req.method!=="POST")return new Response("Method not allowed",{status:405});
 const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
 const {data:{user}}=await supabase.auth.getUser();if(!user)return Response.json({error:"Sign in required"},{status:401});
 const {orderID}=await req.json();if(typeof orderID!=="string"||orderID.length>100)return Response.json({error:"Invalid order"},{status:400});
 const env=Deno.env.get("PAYPAL_ENV")==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";
 const basic=btoa(`${Deno.env.get("PAYPAL_CLIENT_ID")}:${Deno.env.get("PAYPAL_SECRET")}`);
 const tr=await fetch(env+"/v1/oauth2/token",{method:"POST",headers:{Authorization:`Basic ${basic}`,"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"});
 const token=await tr.json();if(!token.access_token)return Response.json({error:"PayPal auth failed"},{status:502});
 const cr=await fetch(env+`/v2/checkout/orders/${encodeURIComponent(orderID)}/capture`,{method:"POST",headers:{Authorization:`Bearer ${token.access_token}`,"Content-Type":"application/json"}});
 const result=await cr.json();return Response.json({status:result.status,details:result});
});
