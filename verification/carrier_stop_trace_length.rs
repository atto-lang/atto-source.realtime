//! Exact pinned STOP rank and trace theorem replay.
use std::{env,fs,io::Write,path::Path,process::{Command,ExitCode,Stdio}};
const BASE:&str="formal/CarrierStopQuiescenceRank.smt2";
const TRACE:&str="formal/CarrierStopTraceLength.smt2";
const MUTANTS:&[(&str,&str,&str,&[usize])]=&[
    ("credit-max","(<= (q s) (p s))","(>= (q s) (p s))",&[6,7]),
    ("claim-ignored","(ite (= t (claim s)) 1 0)","(ite (= t (claim s)) 0 0)",&[4,9]),
    ("slow-as-fast","(ite (> (credit s) 0) (claim s) (choose s))","(choose s)",&[6]),
    ("trace-no-claim","(+ claims (claim-bit x y))","claims",&[9]),
];
fn read_pinned(path:&str,sha:&str)->Result<String,String>{
    let o=Command::new("git").args(["hash-object",path]).output().map_err(|e|e.to_string())?;
    if !o.status.success()||!o.stderr.is_empty()||o.stdout!=format!("{sha}\n").as_bytes(){return Err("model hash mismatch".into());}
    fs::read_to_string(path).map_err(|e|e.to_string())
}
fn solve(s:&str,input:&Path)->Result<Vec<bool>,String>{
    let mut f=fs::OpenOptions::new().write(true).create_new(true).open(input).map_err(|e|e.to_string())?;
    f.write_all(s.as_bytes()).map_err(|e|e.to_string())?;drop(f);
    let o=Command::new("timeout").args(["60s","z3","-smt2"]).arg(input).stdin(Stdio::null()).output();
    fs::remove_file(input).map_err(|e|e.to_string())?;
    let o=o.map_err(|e|e.to_string())?;
    if !o.status.success()||!o.stderr.is_empty(){return Err("solver failure".into());}
    let v=std::str::from_utf8(&o.stdout).map_err(|_|"invalid utf8")?.lines().map(|x|match x{"sat"=>Ok(true),"unsat"=>Ok(false),_=>Err("invalid solver row".to_owned())}).collect::<Result<Vec<_>,_>>()?;
    if v.len()!=29{return Err("transcript length".into());}Ok(v)
}
fn run()->Result<(),String>{
    let args:Vec<_>=env::args_os().collect();
    if args.len()!=2{return Err("usage: trace-replay FRESH_TEMP_DIR".into());}
    let input=Path::new(&args[1]).join("trace.smt2");
    let base=read_pinned(BASE,"780a90fbeaf71d6d138df4c206ff361797d2989d")?;
    let trace=read_pinned(TRACE,"378398f5600021cc226c67a61cced434a2bd4303")?;
    let expected=(0..29).map(|i|(10..17).contains(&i)||i>=27).collect::<Vec<_>>();
    if solve(&format!("{base}{trace}"),&input)?!=expected{return Err("baseline mismatch".into());}
    println!("BASELINE: 20 UNSAT, 9 SAT");
    for &(name,before,after,changes) in MUTANTS{
        if before==after||trace.matches(before).count()!=1{return Err("ambiguous mutation".into());}
        let mut want=expected.clone();
        for &q in changes{
            let i=17+q.checked_sub(1).ok_or("invalid query")?;
            if want.get(i)!=Some(&false){return Err("invalid mutation query".into());}want[i]=true;
        }
        if solve(&format!("{base}{}",trace.replacen(before,after,1)),&input)?!=want{return Err(format!("negative control {name}"));}
        println!("MUTANT {name}: detected at {changes:?}");
    }
    println!("PASS: exact pinned STOP trace proof and four mutation controls");Ok(())
}
fn main()->ExitCode{match run(){Ok(())=>ExitCode::SUCCESS,Err(e)=>{eprintln!("{e}");ExitCode::FAILURE}}}
