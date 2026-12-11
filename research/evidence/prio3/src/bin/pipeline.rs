//! JSON stdin bridge for the synthetic end-to-end test. Not a privacy boundary.
use prio::{codec::{Decode, Encode, ParameterizedDecode},field::{Field64,FieldElement},
 vdaf::{prio3::Prio3Count,test_utils::run_vdaf_prepare,Aggregator,Client,Collector,Vdaf}};
use rand::{rngs::OsRng,RngCore};
use serde_json::{json,Value};
use std::{collections::HashSet,error::Error,io::{self,Read}};
type Res<T>=Result<T,Box<dyn Error>>;
type Input=<Prio3Count as Vdaf>::InputShare;
type Public=<Prio3Count as Vdaf>::PublicShare;
type Output=<Prio3Count as Vdaf>::OutputShare;
fn random16()->[u8;16]{let mut a=[0;16];OsRng.fill_bytes(&mut a);a}
fn bytes(v:&Value)->Res<Vec<u8>>{Ok(serde_json::from_value(v.clone())?)}
fn main()->Res<()>{
 let mut data=String::new();io::stdin().take(16_000_000).read_to_string(&mut data)?;
 let req:Value=serde_json::from_str(&data)?;
 let vdaf=Prio3Count::new_count(2)?;
 let reply=match req["op"].as_str(){
  Some("shard")=>{
   let bit=req["bit"].as_bool().ok_or("bit required")?;
   let nonce=random16();
   let (public,shares)=vdaf.shard(&bit,&nonce)?;
   let mut left=shares[0].get_encoded()?;
   let right=shares[1].get_encoded()?;
   if req["tamper"].as_bool()==Some(true){
    if !bit{return Err("tamper expects positive fixture".into());}
    let n=Field64::ENCODED_SIZE;
    let v=Field64::get_decoded(&left[..n])?+Field64::one();
    left[..n].copy_from_slice(&v.get_encoded()?);
   }
   json!({"nonce":nonce,"public":public.get_encoded()?,"shares":[left,right]})
  }
  Some("aggregate")=>{
   let reports=req["reports"].as_array().ok_or("reports required")?;
   let minimum=req["minimum"].as_u64().ok_or("minimum required")? as usize;
   if minimum<2||reports.len()>10_000{return Err("invalid cohort".into());}
   let key=random16();let mut nonces=HashSet::new();
   let mut out:[Vec<Output>;2]=[Vec::new(),Vec::new()];
   let mut rejected=0;
   for r in reports{
    let nonce:[u8;16]=bytes(&r["nonce"])?.try_into().map_err(|_|"nonce length")?;
    if !nonces.insert(nonce){return Err("duplicate nonce".into());}
    let attempt=(||->Res<Vec<Output>>{
     let public=Public::get_decoded_with_param(&vdaf,&bytes(&r["public"])?)?;
     let shares=[Input::get_decoded_with_param(&(&vdaf,0usize),&bytes(&r["shares"][0])?)?,
                 Input::get_decoded_with_param(&(&vdaf,1usize),&bytes(&r["shares"][1])?)?];
     Ok(run_vdaf_prepare(&vdaf,&key,&(),&nonce,public,shares)?)
    })();
    match attempt{Ok(o)=>{if o.len()!=2{return Err("output count".into());}for (d,s) in out.iter_mut().zip(o){d.push(s);}},
     Err(_)=>rejected+=1}
   }
   let n=out[0].len();if n<minimum{return Err("insufficient verified cohort".into());}
   let sums=[vdaf.aggregate(&(),std::mem::take(&mut out[0]))?,vdaf.aggregate(&(),std::mem::take(&mut out[1]))?];
   let positive=vdaf.unshard(&(),sums,n)?;
   if positive>n as u64{return Err("invalid count".into());}
   json!({"accepted":n,"rejected":rejected,"positive":positive})
  }
  _=>return Err("unknown operation".into()),
 };
 println!("{}",serde_json::to_string(&reply)?);Ok(())
}
