// Supabase Edge Function: paypal-create-order
// Set PAYPAL_CLIENT_ID, PAYPAL_SECRET and PAYPAL_ENV (sandbox or live) as server secrets.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
serve(async (req) => {
  if(req.method!=="POST") return new Response("Method not allowed",{status:405});
  const supabase=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{global:{headers:{Authorization:req.headers.get("Authorization")||""}}});
  const {data:{user}}=await supabase.auth.getUser(); if(!user) return Response.json({error:"Sign in required"},{status:401});
  const {items}=await req.json(); if(!Array.isArray(items)||!items.length||items.length>20) return Response.json({error:"Invalid cart"},{status:400});
  const ids=items.map((x:any)=>x.product_id);
  const {data:products,error}=await supabase.from("products").select("id,name,price_cents,active").in("id",ids).eq("active",true);
  if(error||!products||products.length!==items.length) return Response.json({error:"Invalid products"},{status:400});
  let total=0; for(const p of products){const q=Math.max(1,Math.min(10,Number(items.find((x:any)=>x.product_id===p.id)?.quantity||1)));total+=p.price_cents*q;}
  const env=Deno.env.get("PAYPAL_ENV")==="live"?"https://api-m.paypal.com":"https://api-m.sandbox.paypal.com";
  const basic=btoa(`${Deno.env.get("PAYPAL_CLIENT_ID")}:${Deno.env.get("PAYPAL_SECRET")}`);
  const tokenRes=await fetch(env+"/v1/oauth2/token",{method:"POST",headers:{Authorization:`Basic ${basic}`,"Content-Type":"application/x-www-form-urlencoded"},body:"grant_type=client_credentials"});
  const token=await tokenRes.json(); if(!token.access_token)return Response.json({error:"PayPal auth failed"},{status:502});
  const orderRes=await fetch(env+"/v2/checkout/orders",{method:"POST",headers:{Authorization:`Bearer ${token.access_token}`,"Content-Type":"application/json"},body:JSON.stringify({intent:"CAPTURE",purchase_units:[{amount:{currency_code:"EUR",value:(total/100).toFixed(2)}}]})});
  const order=await orderRes.json(); if(!order.id)return Response.json({error:"PayPal order failed"},{status:502});
  return Response.json({id:order.id,approve_url:order.links?.find((l:any)=>l.rel==="approve")?.href});
});
