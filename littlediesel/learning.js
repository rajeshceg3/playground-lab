/* The journey: five moves the learner makes on the engine itself.
   No choice buttons. Each step waits for one gesture on one part. */
export const STEPS = [
  {
    id: "cover",
    kicker: "A diesel engine",
    title: "How does a diesel turn a wheel?",
    copy: "Here it is on the bench. A piston slides in a barrel, and a rod ties it to a crank. Turn the wheel and watch them move together.",
    hint: "Turn the wheel",
    act: "crank",
    optional: true,
    next: "Start learning",
  },
  {
    id: "air",
    kicker: "Move 1 of 4 · Air in",
    title: "Burning needs air. Where does it get in?",
    copy: "",
    hint: "Tap the green valve",
    act: "inlet",
    next: "Next move",
    after: "In. The open valve lets air rush in as the piston drops.",
  },
  {
    id: "squeeze",
    kicker: "Move 2 of 4 · Squeeze",
    title: "Now the air is trapped. What happens when the piston squeezes it?",
    copy: "",
    hint: "Turn the wheel",
    act: "crank",
    next: "Next move",
    after: "Squeezed. Trapped air gets so hot it can light fuel.",
  },
  {
    id: "power",
    kicker: "Move 3 of 4 · Push",
    title: "The air is hot and ready. How does fuel get in?",
    copy: "",
    hint: "Tap the orange injector",
    act: "injector",
    next: "Next move",
    after: "The spray burns in the hot air and shoves the piston down.",
  },
  {
    id: "exhaust",
    kicker: "Move 4 of 4 · Out",
    title: "Burnt gas is still inside. How does it get out?",
    copy: "",
    hint: "Tap the purple valve",
    act: "exhaust",
    next: "One more try",
    after: "Out. The rising piston pushes the used gas through the open valve.",
  },
  {
    id: "trial",
    kicker: "One more try",
    title: "Same squeeze, but leave the inlet open. Does the air still get hot?",
    copy: "",
    hint: "Tap the green valve",
    act: "inlet",
    next: "Put it together",
    after: "The air slid back out. No squeeze, no heat, no push.",
  },
  {
    id: "recap",
    kicker: "All four moves",
    title: "Air in. Squeeze it hot. Fuel lights. Gas out.",
    copy: "Every turn of the wheel does all four, one after another. Watch the whole cycle run.",
    next: "Run the whole cycle",
  },
  {
    id: "end",
    kicker: "That's a diesel",
    title: "No spark plug anywhere.",
    copy: "The squeeze itself makes the heat that lights the fuel. That is the whole diesel secret.",
    next: "Watch it again",
  },
];
export function createJourney() {
  return { i: 0, done: false, running: false };
}
export function reduce(j, a) {
  const n = { ...j };
  if (a.type === "reset") return createJourney();
  if (a.type === "did") n.done = true;
  if (a.type === "next" && j.i < STEPS.length - 1) {
    n.i = j.i + 1;
    n.done = false;
    n.running = false;
  }
  if (a.type === "back" && j.i > 0) {
    n.i = j.i - 1;
    n.done = true;
    n.running = false;
  }
  if (a.type === "run") n.running = true;
  if (a.type === "stop") n.running = false;
  return n;
}
