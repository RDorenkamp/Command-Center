/* =========================================================
   COMMAND CENTER — training plan (step 2.4)
   Your 12-week program, carried over from Field Book.
   Change exercises, sets, reps or the weekly schedule here.
   Keep each exercise "id" the same so your history still lines up.
   ========================================================= */
(function () {
  "use strict";
  /* 12-week block: weeks 1-2 find your weights, 3-5 build, 6 deload, 7-11 build, 12 test + deload */
  const PH=[null,"intro","intro","build","build","build","deload","build","build","build","build","build","test"];
  const PHASE={
    intro:{lbl:"Find your weights",sets:2,tip:"Do 2 sets of each exercise. Pick weights you could lift 3 more times than the reps listed. Learn the movements and write down what you used. Those numbers are your starting point."},
    build:{lbl:"Build",sets:0,tip:"Do every set. End each set with 1–2 reps left in the tank. When you hit the top of the rep range on every set, add weight next time."},
    deload:{lbl:"Deload",sets:2,tip:"An easier week so your body catches up. Do 2 sets of each exercise at last week's weights, and keep the cardio. You'll come back stronger."},
    test:{lbl:"Test + deload",sets:2,tip:"Last week of the block. Do 2 sets, and on the first lift of each day see how many reps you can get with last week's weight. Then start a new block."},
    done:{lbl:"Block complete",sets:0,tip:"You finished the 12 weeks. Start a new block to keep the progression going."}
  };
  const ROUNDS={1:5,2:5,3:6,4:6,5:6,6:4,7:7,8:7,9:7,10:8,11:8,12:5};
  const PLAN={
    lowerA:{name:"Lower A",short:"Lower A",abbr:"LA",focus:"Legs, strength",fin:"10 min incline walk on the treadmill at a pace where you can still talk (zone 2).",finMin:10,
      warm:"5 min brisk treadmill walk, then 10 bodyweight squats, 10 leg swings each leg and 10 glute bridges. Do one light set of squats before your first working set.",
      ex:[
        {id:"sq",n:"Smith machine squat",k:"lift",s:3,r:"6–8",hi:8,rest:"2–3 min",cue:"Feet shoulder-width, slightly in front of the bar. Sit down until your thighs are about parallel, then drive up through your whole foot.",alt:"Barbell back squat in the rack with the safeties set"},
        {id:"rdl",n:"Romanian deadlift (barbell)",k:"lift",s:3,r:"8–10",hi:10,rest:"2 min",cue:"Soft knees. Push your hips back until you feel a stretch in your hamstrings. Keep the bar close to your legs and your back flat.",alt:"Dumbbell Romanian deadlift"},
        {id:"lp",n:"Leg press (Parabody)",k:"lift",s:3,r:"10–12",hi:12,rest:"90 sec",cue:"Lower until your knees are near 90°. Don't let your lower back peel off the pad."},
        {id:"lc",n:"Leg curl (Parabody)",k:"lift",s:3,r:"10–12",hi:12,rest:"60–90 sec",cue:"Squeeze at the top, then lower slowly for a 3-count."},
        {id:"calf",n:"Standing calf raise (Smith bar)",k:"lift",s:3,r:"12–15",hi:15,rest:"60 sec",cue:"Balls of your feet on a plate. Full stretch at the bottom, pause for a second at the top.",alt:"Dumbbells in each hand"},
        {id:"pallof",n:"Cable Pallof press",k:"lift",s:3,r:"10 /side",hi:10,rest:"45 sec",cue:"Stand side-on to the cable at chest height. Press the handle straight out and don't let it twist you."}
      ]},
    upperA:{name:"Upper A",short:"Upper A",abbr:"UA",focus:"Press and pull, strength",fin:"10 min incline walk at a conversational pace (zone 2).",finMin:10,
      warm:"5 min easy treadmill walk, then arm circles, 15 band or light-cable pull-aparts, and one light set of bench press.",
      ex:[
        {id:"bp",n:"Smith machine bench press",k:"lift",s:3,r:"6–8",hi:8,rest:"2–3 min",cue:"Shoulder blades pinched and down. Lower the bar to mid-chest, then press up.",alt:"Barbell bench press with the safeties set"},
        {id:"lat",n:"Lat pulldown, wide grip",k:"lift",s:3,r:"8–10",hi:10,rest:"2 min",cue:"Pull the bar to your upper chest, elbows down and back. Lean back only a little."},
        {id:"row",n:"Seated cable row",k:"lift",s:3,r:"8–10",hi:10,rest:"2 min",cue:"Sit tall. Pull the handle to your belly button and squeeze your shoulder blades together."},
        {id:"ohp",n:"Seated dumbbell shoulder press",k:"lift",s:3,r:"8–10",hi:10,rest:"90 sec",cue:"Start with the dumbbells at shoulder height. Press up without arching your lower back."},
        {id:"face",n:"Cable face pull (rope)",k:"lift",s:3,r:"12–15",hi:15,rest:"60 sec",cue:"Pulley at forehead height. Pull the rope toward your eyes with your hands apart and elbows high. Good for posture and healthy shoulders."},
        {id:"curl",n:"EZ-bar curl",k:"lift",s:2,r:"10–12",hi:12,rest:"60 sec",cue:"Elbows pinned to your sides. No swinging."},
        {id:"push",n:"Rope triceps pushdown",k:"lift",s:2,r:"10–12",hi:12,rest:"60 sec",cue:"Elbows stay at your sides. Spread the rope at the bottom."}
      ]},
    cond:{name:"Conditioning + core",short:"Cardio",abbr:"C",focus:"Stamina",fin:"",finMin:0,
      warm:"5 min easy walk on the treadmill, building to a brisk pace.",
      ex:[
        {id:"tm",n:"Treadmill intervals",k:"intervals",r:"rounds",cue:w=>"After your warm-up, do "+(ROUNDS[w]||6)+" rounds of 1 min hard and 2 min easy walking. Hard means a speed or incline you can just hold for the full minute. Finish with a 5 min cool-down walk."},
        {id:"deadbug",n:"Dead bug",k:"reps",s:3,r:"10 /side",cue:"Lower back pressed into the floor. Slowly reach the opposite arm and leg out, then switch.",circuit:1},
        {id:"chop",n:"Cable woodchop",k:"lift",s:3,r:"10 /side",hi:10,cue:"Pulley high. Rotate through your hips and chest, pulling the handle down and across your body.",circuit:1},
        {id:"plank",n:"Plank",k:"hold",s:3,r:"30–45 sec",cue:"Straight line from head to heels. Squeeze your glutes and brace your stomach.",circuit:1},
        {id:"splank",n:"Side plank",k:"hold",s:3,r:"20–30 sec /side",cue:"Elbow under your shoulder, hips up. Do both sides.",circuit:1},
        {id:"carry",n:"Farmer carry (dumbbells)",k:"lift",s:3,r:"40 steps",hi:40,cue:"Heavy dumbbells, stand tall, short quick steps. Great for grip and stamina.",circuit:1}
      ]},
    lowerB:{name:"Lower B",short:"Lower B",abbr:"LB",focus:"Single-leg and glutes",fin:"12 min incline walk at a conversational pace (zone 2).",finMin:12,
      warm:"5 min brisk treadmill walk, then 10 walking lunges, 10 glute bridges and 10 bodyweight squats.",
      ex:[
        {id:"bss",n:"Bulgarian split squat (dumbbells)",k:"lift",s:3,r:"8–10 /leg",hi:10,rest:"90 sec",cue:"Back foot on the bench, most of your weight on the front leg. Lower straight down.",alt:"Smith machine reverse lunge"},
        {id:"ht",n:"Smith machine hip thrust",k:"lift",s:3,r:"10–12",hi:12,rest:"90 sec",cue:"Upper back on the bench, padded bar across your hips. Drive up until your hips are level and squeeze for a second.",alt:"Barbell glute bridge on the floor"},
        {id:"lpw",n:"Leg press, feet high and wide",k:"lift",s:3,r:"12–15",hi:15,rest:"90 sec",cue:"Feet high on the platform to work more glute and hamstring."},
        {id:"le",n:"Leg extension (Parabody)",k:"lift",s:3,r:"12–15",hi:15,rest:"60 sec",cue:"Pause at the top, then lower slowly."},
        {id:"pt",n:"Cable pull-through (rope)",k:"lift",s:3,r:"12–15",hi:15,rest:"60 sec",cue:"Low pulley, face away from the stack. Hinge at the hips like a deadlift and snap your hips forward."},
        {id:"scalf",n:"Seated calf raise (dumbbells on knees)",k:"lift",s:3,r:"15–20",hi:20,rest:"45 sec",cue:"Balls of your feet on a plate. Slow and full range."}
      ]},
    upperB:{name:"Upper B",short:"Upper B",abbr:"UB",focus:"Chest, back, shoulders, arms",fin:"10 min incline walk at a conversational pace (zone 2).",finMin:10,
      warm:"5 min easy treadmill walk, arm circles, 15 light face pulls and one light set of incline press.",
      ex:[
        {id:"idb",n:"Incline dumbbell press",k:"lift",s:3,r:"10–12",hi:12,rest:"90 sec",cue:"Bench at about 30°. Lower the dumbbells to your upper chest and press up."},
        {id:"cg",n:"Close-grip lat pulldown",k:"lift",s:3,r:"10–12",hi:12,rest:"90 sec",cue:"V-handle or underhand grip. Pull to your upper chest and squeeze your lats."},
        {id:"dbr",n:"One-arm dumbbell row",k:"lift",s:3,r:"10–12 /side",hi:12,rest:"60 sec",cue:"Hand and knee on the bench. Pull the dumbbell to your hip, not your chest."},
        {id:"pec",n:"Pec deck (Parabody)",k:"lift",s:3,r:"12–15",hi:15,rest:"60 sec",cue:"Slight bend in your elbows. Squeeze for a second when the pads meet.",alt:"Cable fly on the Drone2"},
        {id:"lr",n:"Cable lateral raise",k:"lift",s:3,r:"12–15 /side",hi:15,rest:"45 sec",cue:"Low pulley. Lead with your elbow and stop at shoulder height."},
        {id:"hc",n:"Dumbbell hammer curl",k:"lift",s:2,r:"12–15",hi:15,rest:"45 sec",cue:"Thumbs up, elbows still."},
        {id:"ote",n:"Overhead rope triceps extension",k:"lift",s:2,r:"12–15",hi:15,rest:"45 sec",cue:"Face away from the pulley, elbows by your ears. Straighten your arms fully."}
      ]},
    zone2:{name:"Zone 2 + mobility",short:"Easy cardio",abbr:"Z2",focus:"Optional, easy",fin:"",finMin:0,
      warm:"No warm-up needed. Start easy.",
      ex:[
        {id:"z2",n:"Easy cardio",k:"cardio",r:"30–45 min",cue:"Incline treadmill walk or a walk outside, at a pace where you can talk in full sentences. A walk or bike ride with the kids counts."},
        {id:"mob",n:"Mobility",k:"check",r:"10 min",cue:"Stretch your hip flexors, hamstrings, chest and upper back. Hold each stretch for about 30 seconds."}
      ]},
    rest:{name:"Rest",short:"Rest",abbr:"R",focus:"Recovery",fin:"",finMin:0,warm:"",ex:[]}
  };
  const SCHED={1:"lowerA",2:"upperA",3:"cond",4:"lowerB",5:"upperB",6:"zone2",0:"rest"};
  const MAIN5=["lowerA","upperA","cond","lowerB","upperB"],PICK=["lowerA","upperA","cond","lowerB","upperB","zone2"];
  window.CC_PLAN = { PH, PHASE, ROUNDS, PLAN, SCHED, MAIN5, PICK };
})();
