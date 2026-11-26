// Supabase Edge Function: stripe-checkout
// Deploy with STRIPE_SECRET_KEY and SITE_URL secrets. Never expose the secret key in browser code.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", {status:405});
  const auth = req.headers.get("Authorization") || "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {global:{headers:{Authorization:auth}}});
  const {data:{user},error:userErr} = await supabase.auth.getUser();
  if (userErr || !user) return Response.json({error:"Sign in required"},{status:401});
  const {items} = await req.json();
  if (!Array.isArray(items) || items.length < 1 || items.length > 20) return Response.json({error:"Invalid cart"},{status:400});
  // Always load prices from the database; never trust prices sent by the browser.
  const ids = items.map((x:any)=>x.product_id);
  const {data:products,error} = await supabase.from("products").select("id,name,price_cents,active").in("id",ids).eq("active",true);
  if(error || !products || products.length !== items.length) return Response.json({error:"Invalid products"},{status:400});
  const line_items = products.map((p:any)=>({price_data:{currency:"eur",product_data:{name:p.name},unit_amount:p.price_cents},quantity:Math.max(1,Math.min(10,Number(items.find((x:any)=>x.product_id===p.id)?.quantity||1)))}));
  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {apiVersion:"2023-10-16"});
  const session = await stripe.checkout.sessions.create({mode:"payment",line_items,success_url:Deno.env.get("SITE_URL")+"/?payment=success",cancel_url:Deno.env.get("SITE_URL")+"/?payment=cancel",client_reference_id:user.id});
  return Response.json({url:session.url});
});
