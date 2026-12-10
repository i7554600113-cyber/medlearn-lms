// AI Tutor.
// Uses the Google Gemini API (free tier) ONLY when GEMINI_API_KEY is set.
// Otherwise it answers from a built-in study bank (simple-English explanations
// + generated practice MCQs) and labels the answer as "Study-bank answer —
// no AI API key configured", so it never pretends a live model answered.
const BANK: { keys: string[]; title: string; body: string }[] = [
  {
    keys: ["heart", "cardiac", "circulation", "blood pressure"],
    title: "The Heart & Circulation",
    body: "The heart is a muscular pump with four chambers: two atria (top) and two ventricles (bottom). Blood flows: body → right atrium → right ventricle → lungs (to pick up oxygen) → left atrium → left ventricle → body. The left ventricle has the thickest wall because it pumps blood to the whole body. Blood pressure is the force of blood on artery walls: systolic (when the heart contracts, ~120 mmHg) over diastolic (when it relaxes, ~80 mmHg).",
  },
  {
    keys: ["neuron", "nerve", "action potential", "synapse"],
    title: "Neurons & Action Potentials",
    body: "A neuron has dendrites (receive signals), a cell body, and an axon (sends signals). A signal travels as an action potential: 1) Resting membrane potential is about −70 mV. 2) A stimulus opens Na+ channels — Na+ rushes in (depolarisation, up to +30 mV). 3) K+ channels open — K+ leaves (repolarisation). 4) Brief hyperpolarisation, then rest is restored by the Na+/K+ pump. At the synapse, the signal crosses as a chemical (neurotransmitter) to the next cell.",
  },
  {
    keys: ["kidney", "nephron", "urine", "filtration"],
    title: "The Kidney & Nephron",
    body: "Each kidney has about 1 million nephrons. A nephron has: glomerulus (filters blood), Bowman's capsule, proximal tubule, loop of Henle, distal tubule, collecting duct. Steps: 1) Filtration — blood pressure forces water, salts, glucose and urea out of the glomerulus. 2) Reabsorption — useful glucose, most water and salts are taken back into blood. 3) Secretion — extra H+ and K+ are added to the tubule. 4) What remains is urine. ADH (antidiuretic hormone) controls how much water is reabsorbed — more ADH means less, more concentrated urine.",
  },
  {
    keys: ["enzyme", "biochemistry", "protein", "amino acid"],
    title: "Enzymes & Proteins",
    body: "Enzymes are biological catalysts — they speed up reactions without being used up. They work by lowering activation energy. Each enzyme has an active site that fits one specific substrate (lock-and-key / induced-fit). Enzyme activity is affected by temperature (best near 37 °C, destroyed by high heat), pH (each enzyme has an optimum pH), substrate concentration, and inhibitors. Proteins are chains of amino acids folded into a 3D shape; the shape decides the function. Denaturation (by heat or extreme pH) unfolds the protein and stops it working.",
  },
  {
    keys: ["bone", "skeleton", "osteoblast", "fracture"],
    title: "Bones & the Skeleton",
    body: "Bones give support, protect organs, make blood cells (in marrow) and store calcium. Bone tissue has osteoblasts (build bone), osteocytes (maintain bone) and osteoclasts (break bone down). Long bones have a shaft (diaphysis) and ends (epiphyses) with growth plates in children. Bone heals in stages: haematoma → soft callus → hard callus → remodelling. Calcium and vitamin D are essential for strong bones.",
  },
  {
    keys: ["respiration", "lungs", "breathing", "gas exchange", "alveoli"],
    title: "Respiration & Gas Exchange",
    body: "Air travels: nose/mouth → trachea → bronchi → bronchioles → alveoli. Gas exchange happens in the alveoli — tiny air sacs with thin walls and a rich blood supply. Oxygen diffuses from alveoli into blood; carbon dioxide diffuses from blood into alveoli to be breathed out. Breathing in (inspiration) is active: the diaphragm contracts and moves down, ribs lift, chest volume increases, pressure falls, air flows in. Breathing out is mostly passive relaxation.",
  },
  {
    keys: ["cell", "mitochondria", "nucleus", "membrane"],
    title: "The Cell",
    body: "The cell is the basic unit of life. Key parts: cell membrane (controls what enters/leaves), cytoplasm (jelly where reactions happen), nucleus (holds DNA, controls the cell), mitochondria (release energy by respiration), ribosomes (make proteins), endoplasmic reticulum (transports/folds proteins), Golgi body (packages proteins). The mitochondria is called the powerhouse of the cell because it makes ATP, the cell's energy currency.",
  },
  {
    keys: ["dna", "gene", "genetics", "chromosome", "rna"],
    title: "DNA & Genetics",
    body: "DNA is a double helix made of two strands. Its building blocks are nucleotides: A, T, C, G. A pairs with T, C pairs with G. A gene is a section of DNA that codes for one protein. DNA → (transcription) → mRNA → (translation) → protein. Humans have 46 chromosomes (23 pairs) in each body cell. A mutation is a change in DNA — it can be harmless, harmful, or occasionally useful.",
  },
];

const MCQ_BANK: { q: string; options: string[]; answer: number; explain: string }[] = [
  { q: "Which chamber of the heart pumps blood to the whole body?", options: ["Right atrium", "Right ventricle", "Left atrium", "Left ventricle"], answer: 3, explain: "The left ventricle has the thickest wall and pumps oxygenated blood into the aorta." },
  { q: "What is the resting membrane potential of a neuron?", options: ["+30 mV", "0 mV", "−70 mV", "−120 mV"], answer: 2, explain: "At rest the inside of a neuron is about −70 mV compared with outside." },
  { q: "Where does filtration of blood occur in the kidney?", options: ["Loop of Henle", "Glomerulus", "Collecting duct", "Distal tubule"], answer: 1, explain: "High pressure in the glomerulus forces filtrate into Bowman's capsule." },
  { q: "Which organelle is called the powerhouse of the cell?", options: ["Nucleus", "Ribosome", "Golgi body", "Mitochondria"], answer: 3, explain: "Mitochondria release energy (ATP) by aerobic respiration." },
  { q: "Which vitamin is needed with calcium for strong bones?", options: ["Vitamin A", "Vitamin C", "Vitamin D", "Vitamin B12"], answer: 2, explain: "Vitamin D helps the gut absorb calcium." },
  { q: "In DNA, adenine (A) always pairs with:", options: ["Cytosine (C)", "Guanine (G)", "Thymine (T)", "Uracil (U)"], answer: 2, explain: "Base pairing: A–T and C–G." },
  { q: "Gas exchange in the lungs takes place in the:", options: ["Bronchi", "Trachea", "Alveoli", "Bronchioles"], answer: 2, explain: "Alveoli have thin walls and a dense capillary network for diffusion." },
  { q: "An enzyme works by:", options: ["Raising activation energy", "Lowering activation energy", "Being used up in the reaction", "Changing the products"], answer: 1, explain: "Enzymes lower activation energy so reactions happen faster at body temperature." },
];

export function studyBankAnswer(question: string) {
  const q = question.toLowerCase();
  const hit = BANK.find((b) => b.keys.some((k) => q.includes(k)));
  const mcqs = [...MCQ_BANK].sort(() => 0.5 - Math.random()).slice(0, 3);
  if (hit) {
    return {
      source: "study-bank" as const,
      title: hit.title,
      answer: hit.body,
      mcqs,
    };
  }
  return {
    source: "study-bank" as const,
    title: "Study guidance",
    answer:
      "I could not match that to a topic in the built-in study bank. Try asking about the heart, neurons, kidneys, enzymes, bones, lungs, the cell, or DNA. Tip: break a hard topic into small steps — 1) define the key terms, 2) draw the structure, 3) follow the process in order, 4) test yourself with practice MCQs below.",
    mcqs,
  };
}

export async function askTutor(question: string, subject?: string, lang?: string) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { ...studyBankAnswer(question), aiLive: false };
  try {
    const prompt = `You are Study House AI Tutor for medical/BS students. Explain in simple English${lang === "ur" ? " with an Urdu summary at the end" : ""}, step by step. Subject: ${subject || "general medicine"}. Question: ${question}. Then give 3 practice MCQs with answers.`;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("\n") || "";
    if (!text) throw new Error("Empty Gemini response");
    return { source: "gemini" as const, title: "AI Tutor answer", answer: text, mcqs: [], aiLive: true };
  } catch (e) {
    console.error("Gemini failed, falling back to study bank:", e);
    return { ...studyBankAnswer(question), aiLive: false, aiError: "Live AI unavailable right now — showing study-bank answer." };
  }
}

export function mcqBank() {
  return MCQ_BANK;
}
