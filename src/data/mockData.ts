/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Experiment,
  OfflinePackage
} from '../types';

export const EXPERIMENTS_DATA: Experiment[] = [
  {
    id: 'physics-ohms-law',
    title: "Ohm's Law & Circuit Analysis",
    subject: 'physics',
    gradeLevel: 'Senior 4 (S4)',
    difficulty: 'foundational',
    estimatedMinutes: 20,
    curriculumCode: 'REB-PHY-S4-U5',
    curriculumRef: 'REB Physics S4 Unit 5: Current Electricity & Circuits',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Investigate the linear relationship between voltage, electric current, and resistance in a closed DC circuit.',
    learningObjectives: [
      "Verify the mathematical relationship V = I · R across varied resistance values",
      'Identify and connect circuit components (battery, resistor, switch, ammeter, voltmeter)',
      'Plot voltage versus current data points to determine resistance from the slope',
      'Explain how internal heat dissipation influences conductor resistivity'
    ],
    equipmentList: [
      'Variable DC Power Supply (0–24V)',
      'Precision Ceramic Resistor (10Ω–500Ω)',
      'Digital / Analog DC Ammeter (A)',
      'Digital DC Voltmeter (V)',
      'Single-Pole Single-Throw (SPST) Knife Switch',
      'Copper Connecting Leads with Alligator Clips'
    ],
    safetyNotes: [
      'Keep the circuit switch open while assembling or re-wiring leads to avoid accidental short circuits.',
      'Never connect an ammeter directly in parallel across the DC supply terminals; its very low internal resistance can blow the fuse or overheat wires.',
      'Do not exceed the resistor power rating in physical bench setups—high current causes ceramic resistors to become hot.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Resistance increases or decreases simply because voltage is turned up for an ohmic conductor.',
        correction: 'For an ohmic resistor at constant temperature, resistance R is fixed; increasing voltage V increases current I proportionally so V/I stays constant.'
      },
      {
        misconception: 'Current gets "used up" as it passes through a resistor.',
        correction: 'Electric current (charge flow rate) is identical everywhere in a single series loop; electrical energy is transferred in the resistor, not charge.'
      }
    ],
    instructions: [
      'Assemble the circuit by connecting the DC power supply, resistor, ammeter, and switch in series.',
      'Connect the voltmeter in parallel across the resistor terminals.',
      'Close the circuit switch to allow electric current flow.',
      'Adjust the DC voltage incrementally and observe how the electric current responds on the ammeter.',
      'Record at least 4 coordinate pairs (Voltage vs Current) in the observation table.',
      'Analyze the resulting linear slope (V/I) to determine if it matches the theoretical resistance value.'
    ],
    questions: [
      {
        id: 'ohm-q1',
        question: 'According to Ohm\'s Law, what happens to the current in a circuit if the resistance is doubled while the voltage remains constant?',
        options: [
          'The current doubles',
          'The current is halved',
          'The current remains unchanged',
          'The current quadruples'
        ],
        correctIndex: 1,
        explanation: 'Because I = V / R, current is inversely proportional to resistance. Doubling R halves the current I.'
      },
      {
        id: 'ohm-q2',
        question: 'How should an ammeter and a voltmeter be connected with respect to the component being measured?',
        options: [
          'Both in series',
          'Both in parallel',
          'Ammeter in series, voltmeter in parallel',
          'Ammeter in parallel, voltmeter in series'
        ],
        correctIndex: 2,
        explanation: 'An ammeter has very low resistance and must be connected in series to measure total current; a voltmeter has very high resistance and is connected in parallel to measure potential difference.'
      },
      {
        id: 'ohm-q3',
        question: 'If a 12V potential difference produces a current of 0.25A across a resistor, what is the resistance value?',
        options: [
          '3 Ω',
          '48 Ω',
          '24 Ω',
          '36 Ω'
        ],
        correctIndex: 1,
        explanation: 'Using Ohm\'s Law: R = V / I = 12V / 0.25A = 48 Ω.'
      }
    ],
    xpReward: 150,
    featured: true
  },
  {
    id: 'physics-projectile',
    title: 'Kinematics & Projectile Motion',
    subject: 'physics',
    gradeLevel: 'Senior 4 (S4)',
    difficulty: 'intermediate',
    estimatedMinutes: 25,
    curriculumCode: 'REB-PHY-S4-U2',
    curriculumRef: 'REB Physics S4 Unit 2: Two-Dimensional Kinematics',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Analyze two-dimensional parabolic trajectory, flight time, maximum apex height, and horizontal range under gravity.',
    learningObjectives: [
      'Decompose initial velocity into independent horizontal (vx) and vertical (vy) vectors',
      'Demonstrate that 45° maximizes horizontal range on level ground in the absence of air resistance',
      'Calculate time of flight and maximum height using kinematic equations of motion',
      'Compare gravitational trajectories across Earth, the Moon, and Mars'
    ],
    equipmentList: [
      'Pneumatic Projectile Launcher with Angle Protractor (0°–90°)',
      'Optical Velocity Sensor Gate',
      'Digital Range Distance Sensor (0–120m)',
      'Digital Flight Time Chronometer (ms)',
      'Planetary Gravitational Field Controller (Earth/Moon/Mars)'
    ],
    safetyNotes: [
      'Wear impact safety goggles and keep the downrange landing zone clear before triggering a physical launcher.',
      'Ensure the pneumatic launcher base is clamped securely to the bench so recoil does not alter the launch angle.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Acceleration is zero at the highest point (apex) of a projectile path.',
        correction: 'Only vertical velocity vy is zero at the apex; gravitational acceleration g continues acting downward at 9.8 m/s² throughout the entire flight.'
      },
      {
        misconception: 'Heavier projectiles always fall faster or travel a shorter distance in vacuum.',
        correction: 'In the absence of air resistance, all projectiles experience the same gravitational acceleration regardless of mass.'
      }
    ],
    instructions: [
      'Select a launch angle between 10° and 85° using the angle dial.',
      'Set the initial muzzle velocity (5 m/s to 50 m/s).',
      'Launch the projectile and observe the parabolic flight curve.',
      'Record flight time, maximum vertical height, and total landing distance.',
      'Compare the range of complementary angles (such as 30° and 60°) with identical initial velocity.'
    ],
    questions: [
      {
        id: 'proj-q1',
        question: 'At the exact peak of a projectile\'s trajectory, what is its vertical velocity component (vy)?',
        options: [
          'Zero m/s',
          'Equal to the initial velocity',
          'Equal to the acceleration of gravity',
          'At its maximum value'
        ],
        correctIndex: 0,
        explanation: 'At the apex of parabolic flight, the vertical velocity momentarily ceases (vy = 0) before gravity accelerates the object downwards.'
      },
      {
        id: 'proj-q2',
        question: 'Assuming negligible air resistance on level ground, which launch angle achieves maximum horizontal range?',
        options: [
          '30°',
          '45°',
          '60°',
          '90°'
        ],
        correctIndex: 1,
        explanation: 'Range R = (v₀² sin 2θ) / g. The term sin(2θ) reaches its maximum value of 1 when 2θ = 90°, meaning θ = 45°.'
      },
      {
        id: 'proj-q3',
        question: 'How does launching on the Moon (g = 1.62 m/s²) affect horizontal range compared to Earth (g = 9.8 m/s²)?',
        options: [
          'Range decreases significantly',
          'Range remains unchanged',
          'Range increases approximately sixfold',
          'The projectile fails to return to the surface'
        ],
        correctIndex: 2,
        explanation: 'Since R is inversely proportional to g (R ∝ 1/g), the lower lunar gravity allows a much longer flight time and approximately 6 times greater range.'
      }
    ],
    xpReward: 160,
    featured: true
  },
  {
    id: 'chemistry-titration',
    title: 'Acid-Base Titration (HCl & NaOH)',
    subject: 'chemistry',
    gradeLevel: 'Senior 5 (S5)',
    difficulty: 'intermediate',
    estimatedMinutes: 25,
    curriculumCode: 'REB-CHE-S5-U6',
    curriculumRef: 'REB Chemistry S5 Unit 6: Volumetric Analysis & Equilibria',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Standardize a strong acid solution by titrating against standardized sodium hydroxide using phenolphthalein indicator.',
    learningObjectives: [
      'Master volumetric techniques with burette stopcock control and meniscus reading',
      'Recognize the distinct equivalence point marked by a persistent pale pink color transition',
      'Plot a volumetric titration curve (pH versus volume of NaOH added)',
      'Calculate the exact molarity of unknown acid using MaVa = MbVb stoichiometry'
    ],
    equipmentList: [
      '50.0 mL Precision Glass Burette (0.1 mL graduations)',
      '250 mL Pyrex Conical Erlenmeyer Flask',
      '25.0 mL Volumetric Pipette & Filler Bulb',
      '0.100 M Standard Sodium Hydroxide (NaOH) titrant',
      '0.100 M Hydrochloric Acid (HCl) sample',
      'Phenolphthalein Indicator Solution & Dropper',
      'Digital pH Sensor Probe with Real-time Readout'
    ],
    safetyNotes: [
      'Wear chemical splash goggles, lab coat, and nitrile gloves—both 0.1 M HCl and NaOH are corrosive irritants to eyes and skin.',
      'Always use a pipette filler bulb instead of mouth pipetting when transferring acids or alkalis.',
      'Fill the burette below eye level using a small funnel and remove the funnel before taking the initial meniscus reading.'
    ],
    commonMisconceptions: [
      {
        misconception: 'The endpoint (indicator color change) and stoichiometric equivalence point are always identical.',
        correction: 'The equivalence point is where moles of H⁺ equal moles of OH⁻ (pH 7.0 for HCl/NaOH); phenolphthalein changes color at pH 8.2–10.0, which coincides closely on the steep vertical titration jump.'
      },
      {
        misconception: 'A deep bright magenta flask means an accurate titration.',
        correction: 'Deep magenta indicates overshooting the endpoint with excess NaOH; a valid endpoint is the first pale pink tint persisting for 30 seconds.'
      }
    ],
    instructions: [
      'Fill the burette with 0.100 M NaOH solution to the 0.0 mL mark.',
      'Pipette 25.0 mL of hydrochloric acid into the conical flask.',
      'Add 2–3 drops of phenolphthalein indicator; observe that the acidic solution remains crystal clear.',
      'Carefully release NaOH titrant drop by drop while swirling the flask.',
      'Slow down addition near the expected endpoint (around 24.5 mL).',
      'Stop at the first appearance of a permanent faint pink tint lasting over 30 seconds, and log the volume.'
    ],
    questions: [
      {
        id: 'titr-q1',
        question: 'What color does phenolphthalein turn when transitioning from an acidic medium to an alkaline medium?',
        options: [
          'Yellow to blue',
          'Colorless to pink/magenta',
          'Red to green',
          'Orange to yellow'
        ],
        correctIndex: 1,
        explanation: 'Phenolphthalein is completely colorless below pH 8.2 and turns distinct pink/magenta in alkaline conditions (pH 8.2–10.0).'
      },
      {
        id: 'titr-q2',
        question: 'At the stoichiometric equivalence point of titrating 25.0 mL of 0.10 M HCl with 0.10 M NaOH, what is the expected pH at 25°C?',
        options: [
          'pH 3.0',
          'pH 7.0',
          'pH 10.0',
          'pH 14.0'
        ],
        correctIndex: 1,
        explanation: 'A strong acid (HCl) titrated with a strong base (NaOH) produces neutral salt (NaCl) and water, resulting in pH 7.0 at equivalence.'
      },
      {
        id: 'titr-q3',
        question: 'If 25.0 mL of 0.10 M HCl requires exactly 25.0 mL of NaOH to reach neutralization, what is the concentration of the NaOH?',
        options: [
          '0.05 M',
          '0.10 M',
          '0.20 M',
          '0.25 M'
        ],
        correctIndex: 1,
        explanation: 'From M₁V₁ = M₂V₂: (0.10 M)(25.0 mL) = M₂(25.0 mL) → M₂ = 0.10 M.'
      }
    ],
    xpReward: 175,
    featured: true
  },
  {
    id: 'chemistry-reactions',
    title: 'Chemical Reactions & Precipitations',
    subject: 'chemistry',
    gradeLevel: 'Senior 4 (S4)',
    difficulty: 'foundational',
    estimatedMinutes: 20,
    curriculumCode: 'REB-CHE-S4-U4',
    curriculumRef: 'REB Chemistry S4 Unit 4: Types of Chemical Reactions',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Explore displacement, precipitation, and gas-evolution reactions while tracking thermal energy changes and balanced equations.',
    learningObjectives: [
      'Differentiate between single replacement, double replacement precipitation, and gas evolution',
      'Predict reaction feasibility using the metal activity series (Fe vs Cu)',
      'Write balanced ionic and net ionic equations for aqueous reactions',
      'Record observable qualitative cues: color shifts, bubbling effervescence, and thermal changes'
    ],
    equipmentList: [
      'Borosilicate Reaction Test Tubes & Safety Rack',
      'Iron (Fe) Nail & Zinc (Zn) Granules',
      'Copper(II) Sulfate Solution (0.5 M CuSO₄, vivid blue)',
      'Hydrochloric Acid Solution (1.0 M HCl)',
      'Silver Nitrate (0.1 M AgNO₃) & Sodium Chloride (0.1 M NaCl)',
      'Digital Infrared Reaction Thermometer (°C)',
      'Laboratory Wooden Splint & Gas Testing Chamber'
    ],
    safetyNotes: [
      'Handle silver nitrate (AgNO₃) with gloves; it stains skin dark brown and is hazardous to aquatic life—collect silver chloride waste in a labeled heavy-metal container.',
      'Keep open flames away from hydrogen gas evolution except when performing a controlled small-scale splint pop test behind a safety shield.',
      'Wear eye protection at all times when mixing 1.0 M HCl with reactive metals.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Gas bubbles during zinc + HCl come from boiling water or air trapped on the metal.',
        correction: 'The bubbles are newly formed hydrogen gas (H₂) produced by redox electron transfer from Zn to H⁺ ions.'
      },
      {
        misconception: 'A precipitate dissolves or disappears once stirred.',
        correction: 'An insoluble ionic solid such as AgCl remains suspended as solid particles and settles at the bottom over time.'
      }
    ],
    instructions: [
      'Select a reaction system from the bench (Displacement, Acid-Metal Gas Evolution, or Precipitation).',
      'Add the primary reactant solution into the test tube.',
      'Introduce the secondary chemical reagent and observe immediate physical changes.',
      'Check the live temperature monitor for exothermic or endothermic thermal exchange.',
      'Examine the balanced chemical equation and identify the newly synthesized products.'
    ],
    questions: [
      {
        id: 'rxn-q1',
        question: 'When an iron nail is immersed in blue copper(II) sulfate solution, why does copper deposit on the nail?',
        options: [
          'Iron is less reactive than copper',
          'Iron is more reactive than copper and displaces it from solution',
          'Copper sulfate evaporates leaving pure copper',
          'Iron oxidizes into copper atoms'
        ],
        correctIndex: 1,
        explanation: 'Iron ranks higher than copper in the electrochemical activity series: Fe + CuSO₄ → FeSO₄ + Cu.'
      },
      {
        id: 'rxn-q2',
        question: 'Which gas is released during the vigorous reaction between zinc granules and hydrochloric acid?',
        options: [
          'Carbon dioxide (CO₂)',
          'Oxygen (O₂)',
          'Hydrogen (H₂)',
          'Chlorine (Cl₂)'
        ],
        correctIndex: 2,
        explanation: 'Zn(s) + 2HCl(aq) → ZnCl₂(aq) + H₂(g). Hydrogen gas causes effervescent bubbles and burns with a squeaky "pop" sound.'
      },
      {
        id: 'rxn-q3',
        question: 'What is the white precipitate formed when mixing clear silver nitrate (AgNO₃) and sodium chloride (NaCl)?',
        options: [
          'Sodium nitrate (NaNO₃)',
          'Silver chloride (AgCl)',
          'Silver oxide (Ag₂O)',
          'Sodium chloride crystal (NaCl)'
        ],
        correctIndex: 1,
        explanation: 'Ag⁺(aq) + Cl⁻(aq) → AgCl(s). Silver chloride has extremely low solubility in water and precipitates out as a dense white solid.'
      }
    ],
    xpReward: 140,
    featured: true
  },
  {
    id: 'biology-microscope',
    title: 'Virtual Optical Microscope',
    subject: 'biology',
    gradeLevel: 'Senior 3 (S3) & S4',
    difficulty: 'foundational',
    estimatedMinutes: 20,
    curriculumCode: 'REB-BIO-S4-U1A',
    curriculumRef: 'REB Biology S4 Unit 1: Cell Structure & Microscopy',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Operate a high-magnification compound light microscope to explore plant and animal histology at cellular resolution.',
    learningObjectives: [
      'Master optical alignment: coarse focus, fine focus, condenser iris, and mechanical stage translation',
      'Examine structural differences between plant cells (cell wall, large vacuole) and animal cells',
      'Calculate total optical magnification (Eyepiece 10x × Objective 4x/10x/40x/100x)',
      'Identify chloroplasts, cell walls, nuclei, and plasma membranes on stained specimens'
    ],
    equipmentList: [
      'Binocular Compound Light Microscope with 4-Nosepiece Turret',
      '10x Wide-Field Eyepieces with Micrometer Reticle',
      '4x, 10x, 40x, and 100x (Oil Immersion) Achromatic Objectives',
      'Prepared Glass Slide: Allium cepa (Onion epidermal peel stained with Iodine)',
      'Prepared Glass Slide: Human cheek squamous epithelial cells (Methylene blue)',
      'Prepared Glass Slide: Living Elodea aquatic leaf (active cytoplasmic streaming)',
      'Substage Abbe Condenser with Iris Diaphragm & Variable LED Illuminator'
    ],
    safetyNotes: [
      'Never use the coarse focus knob when a 40x or 100x objective is in position—you can shatter the glass coverslip and scratch the objective lens.',
      'Handle glass slides and coverslips by their edges and dispose of broken glass in a sharps/glass bin.',
      'Iodine and methylene blue stains can irritate eyes and stain skin/clothing; use disposable swabs safely for biological samples.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Turning up lamp brightness to maximum always makes cell organelles clearer.',
        correction: 'Excess illumination washes out transparent unstained structures; adjusting the condenser iris diaphragm improves contrast and resolution.'
      },
      {
        misconception: 'All plant cells (including onion bulb epidermis) contain chloroplasts.',
        correction: 'Underground onion bulb epidermal cells lack chloroplasts because they do not carry out photosynthesis, unlike green leaf cells such as Elodea.'
      }
    ],
    instructions: [
      'Mount a glass specimen slide onto the mechanical stage clip.',
      'Select initial scanning objective (4x or 10x).',
      'Rotate the coarse focus knob until the cellular specimen layer enters the depth of field.',
      'Adjust the fine focus knob to achieve crisp, high-contrast organelle boundary resolution.',
      'Translate stage coordinates (X and Y) to explore different regions of the tissue.',
      'Switch to high-power 40x magnification and inspect individual nuclei and chloroplasts.'
    ],
    questions: [
      {
        id: 'mic-q1',
        question: 'What is the total magnification when using a 10x eyepiece with a 40x high-power objective lens?',
        options: [
          '50x',
          '400x',
          '4000x',
          '40x'
        ],
        correctIndex: 1,
        explanation: 'Total magnification = Eyepiece power × Objective power = 10 × 40 = 400x.'
      },
      {
        id: 'mic-q2',
        question: 'Which prominent organelle is present in onion epidermal cells but absent in human cheek epithelial cells?',
        options: [
          'Nucleus',
          'Mitochondria',
          'Rigid Cellulose Cell Wall',
          'Ribosomes'
        ],
        correctIndex: 2,
        explanation: 'Plant cells possess a rigid outer cellulose cell wall that maintains turgor pressure and structural integrity, which animal cells lack.'
      },
      {
        id: 'mic-q3',
        question: 'Why should you always start focusing with the lowest power objective lens first?',
        options: [
          'It has the brightest light',
          'It provides the widest field of view and safest working distance to avoid crushing the glass slide',
          'It requires less electricity',
          'Higher power lenses only work with colored specimens'
        ],
        correctIndex: 1,
        explanation: 'Lower power objectives have a broader field of view to locate the specimen quickly and maintain large physical clearance between glass and lens.'
      }
    ],
    xpReward: 150,
    featured: true
  },
  {
    id: 'biology-plant-cell',
    title: '3D Interactive Plant Cell Explorer',
    subject: 'biology',
    gradeLevel: 'Senior 4 (S4)',
    difficulty: 'intermediate',
    estimatedMinutes: 25,
    curriculumCode: 'REB-BIO-S4-U1B',
    curriculumRef: 'REB Biology S4 Unit 1: Ultrastructure of Eukaryotic Cells',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Navigate an interactive 3D WebGL plant cell. Dissect and explore internal organelles, membranes, and biochemical functions.',
    learningObjectives: [
      'Locate and identify major plant organelles in full 3D spatial context',
      'Examine the structure and photosynthetic role of Chloroplasts (thylakoid grana & stroma)',
      'Explain the turgor pressure regulation performed by the Large Central Vacuole',
      'Relate organelle structure to plant resilience in African agricultural crops (e.g. cassava, beans, maize)'
    ],
    equipmentList: [
      'WebGL 3D Molecular & Cellular Visualization Engine',
      'Orbital Spatial 3D Camera with 360° Free Rotation & Zoom',
      'Organelle Dissection / Exploded Radial View Control',
      'Organelle Cytoplasmic Cross-Section Cutter',
      'Interactive Biochemical Function Inspector'
    ],
    safetyNotes: [
      'Virtual 3D anatomical model—when comparing against real wet-mount plant tissue slides, wear eye protection and handle stains/razors safely during sectioning.',
      'Take periodic visual breaks when inspecting high-contrast 3D scenes in VR/AR or fullscreen mode.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Plant cells only have chloroplasts and do not need mitochondria.',
        correction: 'Plant cells contain both chloroplasts (to synthesize glucose using light) and mitochondria (to carry out aerobic respiration and generate ATP day and night).'
      },
      {
        misconception: 'The plant cell wall replaces the plasma (cell) membrane.',
        correction: 'Plant cells have BOTH an outer rigid cellulose cell wall for structural support and an inner selectively permeable plasma membrane.'
      }
    ],
    instructions: [
      'Use your mouse or touch controls to rotate the 3D plant cell and inspect outer morphology.',
      'Select individual organelles from the anatomy panel or click directly on 3D structures.',
      'Toggle Exploded Mode to view organelle separation and interior spatial arrangements.',
      'Review the physiological function, ATP/energy involvement, and curriculum notes for each component.'
    ],
    questions: [
      {
        id: 'cell-q1',
        question: 'Which organelle is the primary site of photosynthesis where light energy is converted into chemical glucose?',
        options: [
          'Mitochondria',
          'Chloroplast',
          'Golgi Apparatus',
          'Lysosome'
        ],
        correctIndex: 1,
        explanation: 'Chloroplasts contain green chlorophyll pigments in thylakoid membranes that capture photon energy to fix carbon into sugars.'
      },
      {
        id: 'cell-q2',
        question: 'What happens to a plant cell when its large central vacuole loses water due to prolonged drought?',
        options: [
          'The cell bursts immediately',
          'Turgor pressure drops and the plant wilts (plasmolysis)',
          'Chloroplasts begin dividing faster',
          'The cell wall dissolves'
        ],
        correctIndex: 1,
        explanation: 'The large central vacuole maintains turgor pressure against the cell wall. When it loses water, internal pressure drops, causing visible wilting.'
      },
      {
        id: 'cell-q3',
        question: 'Why are mitochondria often called the "powerhouse of the cell"?',
        options: [
          'They manufacture cellulose for the cell wall',
          'They generate cellular ATP through aerobic cellular respiration',
          'They absorb carbon dioxide from the air',
          'They store excess genetic DNA'
        ],
        correctIndex: 1,
        explanation: 'Mitochondria break down glucose molecules via the citric acid cycle and oxidative phosphorylation to produce ATP energy.'
      }
    ],
    xpReward: 160,
    featured: true
  },
  // Additional catalog experiments for the complete /experiments library
  {
    id: 'physics-optics-snell',
    title: "Light Refraction & Snell's Law",
    subject: 'physics',
    gradeLevel: 'Senior 3 (S3)',
    difficulty: 'foundational',
    estimatedMinutes: 20,
    curriculumCode: 'REB-PHY-S3-U9',
    curriculumRef: 'REB Physics S3 Unit 9: Geometric Optics',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Investigate how light beams bend when transitioning between air, water, and glass media to calculate index of refraction.',
    learningObjectives: [
      'Calculate refractive index using n₁ sin(θ₁) = n₂ sin(θ₂)',
      'Determine critical angle for total internal reflection in optical fibers',
      'Observe wavelength dispersion through a triangular glass prism'
    ],
    equipmentList: ['Semiconductor Laser Ray Box', 'Acrylic Semicircular Block', 'Circular 360° Protractor Table', 'Dense Flint Glass Prism'],
    safetyNotes: [
      'Never look directly into a laser beam or allow specular reflections from glass faces to enter anyone’s eyes.',
      'Handle heavy glass prisms and semicircular blocks carefully on a padded bench to avoid chipping or sharp glass edges.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Angles of incidence and refraction are measured from the glass surface instead of the normal.',
        correction: 'Both θ₁ and θ₂ in Snell’s law are always measured relative to the normal (the line perpendicular to the boundary).'
      },
      {
        misconception: 'Light frequency changes when entering water or glass.',
        correction: 'Frequency stays constant across boundaries; wave speed and wavelength decrease proportionally inside optically denser media.'
      }
    ],
    instructions: ['Direct laser beam at varying incident angles', 'Record angle of refraction', 'Calculate sin(θ1)/sin(θ2)'],
    questions: [
      {
        id: 'snell-q1',
        question: 'A ray enters a glass block from air at an angle to the normal. Which relationship describes the refraction?',
        options: [
          'n₁ cos(θ₁) = n₂ cos(θ₂)',
          'n₁ sin(θ₁) = n₂ sin(θ₂)',
          'n₁θ₁ = n₂θ₂ for every angle',
          'The angle of refraction is always equal to the angle of incidence'
        ],
        correctIndex: 1,
        explanation: 'Snell’s law relates the refractive indices and angles measured from the normal: n₁ sin(θ₁) = n₂ sin(θ₂).'
      },
      {
        id: 'snell-q2',
        question: 'What happens to a light ray entering glass from air at a non-zero angle?',
        options: [
          'It bends away from the normal because glass has a lower refractive index',
          'It bends toward the normal because glass has a higher refractive index',
          'It always reflects completely at the surface',
          'Its frequency increases as it enters the glass'
        ],
        correctIndex: 1,
        explanation: 'Light slows down in glass, which has a higher refractive index than air, so the refracted ray bends toward the normal.'
      },
      {
        id: 'snell-q3',
        question: 'When can total internal reflection occur at a boundary?',
        options: [
          'Light travels from a lower to a higher refractive index at any angle',
          'Light travels from a higher to a lower refractive index and the incidence angle exceeds the critical angle',
          'Light strikes the boundary along the normal',
          'The two materials have identical refractive indices'
        ],
        correctIndex: 1,
        explanation: 'Total internal reflection requires travel from the optically denser medium to a less dense one, with incidence angle greater than the critical angle.'
      },
      {
        id: 'snell-q4',
        question: 'Why does a prism separate white light into colours?',
        options: [
          'Different wavelengths have different refractive indices in the prism',
          'All wavelengths reflect from the prism at exactly the same angle',
          'The prism adds colour by heating the light',
          'The light changes into sound waves inside the prism'
        ],
        correctIndex: 0,
        explanation: 'The prism’s refractive index varies with wavelength, so different colours refract by different amounts.'
      }
    ],
    xpReward: 120
  },
  {
    id: 'chemistry-electrolysis',
    title: 'Electrolysis of Water & Faraday Laws',
    subject: 'chemistry',
    gradeLevel: 'Senior 5 (S5)',
    difficulty: 'advanced',
    estimatedMinutes: 30,
    curriculumCode: 'REB-CHE-S5-U8',
    curriculumRef: 'REB Chemistry S5 Unit 8: Electrochemistry & Electrolytic Cells',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Decompose water into stoichiometric 2:1 volumes of hydrogen and oxygen gas using platinum electrodes.',
    learningObjectives: [
      'Verify the 2:1 gas volumetric ratio between H₂ and O₂',
      'Explain oxidation at the anode and reduction at the cathode',
      'Calculate Faraday constant and electron charge transfer'
    ],
    equipmentList: ['Hofmann Voltameter with Stopcocks', 'Direct Current Power Supply (12V)', 'Platinum Plate Electrodes', 'Dilute Sulfuric Acid Electrolyte'],
    safetyNotes: [
      'Wear splash goggles and gloves when preparing or pouring dilute sulfuric acid (H₂SO₄) electrolyte.',
      'Hydrogen and oxygen gases form an explosive mixture—keep all sparks and open flames away from the voltameter.',
      'Switch off the DC power supply before adjusting electrode leads or opening gas stopcocks.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Oxygen collects at the cathode because oxygen has a negative oxidation state.',
        correction: 'In an electrolytic cell, reduction occurs at the negative cathode (2H⁺ + 2e⁻ → H₂), while oxidation produces O₂ at the positive anode.'
      },
      {
        misconception: 'Equal volumes of hydrogen and oxygen gas are produced because both come from the same water molecule.',
        correction: 'Each H₂O molecule yields twice as many hydrogen atoms as oxygen atoms (2H₂O → 2H₂ + O₂), giving a 2:1 gas volume ratio.'
      }
    ],
    instructions: ['Fill voltameter with electrolyte', 'Apply 12V potential difference', 'Observe gas collection tubes'],
    questions: [
      {
        id: 'electrolysis-q1',
        question: 'Which gas is collected at the cathode during electrolysis of water?',
        options: ['Oxygen, formed by oxidation', 'Hydrogen, formed by reduction', 'Nitrogen, formed by neutralization', 'Carbon dioxide, formed by combustion'],
        correctIndex: 1,
        explanation: 'Reduction occurs at the cathode. Hydrogen ions gain electrons to form hydrogen gas.'
      },
      {
        id: 'electrolysis-q2',
        question: 'For the overall decomposition of water, what is the balanced equation?',
        options: ['H₂O → H₂ + O₂', '2H₂O → 2H₂ + O₂', '2H₂O → H₂ + 2O₂', 'H₂O → 2H₂ + O₂'],
        correctIndex: 1,
        explanation: 'The balanced equation is 2H₂O(l) → 2H₂(g) + O₂(g), conserving both hydrogen and oxygen atoms.'
      },
      {
        id: 'electrolysis-q3',
        question: 'At the same temperature and pressure, what volume ratio of hydrogen to oxygen is expected?',
        options: ['1:1', '1:2', '2:1', '4:1'],
        correctIndex: 2,
        explanation: 'The balanced equation produces two moles of hydrogen for every one mole of oxygen, giving a 2:1 volume ratio under the same conditions.'
      },
      {
        id: 'electrolysis-q4',
        question: 'A current of 2.0 A flows for 300 s. What charge passes through the cell?',
        options: ['150 C', '302 C', '600 C', '6,000 C'],
        correctIndex: 2,
        explanation: 'Charge is Q = It = 2.0 A × 300 s = 600 C.'
      }
    ],
    xpReward: 180
  },
  {
    id: 'biology-photosynthesis',
    title: 'Photosynthesis Rate & Light Intensity',
    subject: 'biology',
    gradeLevel: 'Senior 4 (S4)',
    difficulty: 'intermediate',
    estimatedMinutes: 20,
    curriculumCode: 'REB-BIO-S4-U5',
    curriculumRef: 'REB Biology S4 Unit 5: Plant Nutrition & Bioenergetics',
    simulationType: 'deterministic',
    reviewStatus: 'educator-reviewed',
    reviewedBy: 'HezaLab Science Curriculum Panel',
    summary: 'Count oxygen bubble emissions from underwater Cabomba pondweed under variable light distance and sodium bicarbonate concentration.',
    learningObjectives: [
      'Demonstrate that photosynthetic rate is directly proportional to light intensity up to saturation',
      'Identify carbon dioxide concentration as a secondary limiting factor',
      'Relate inverse-square law of light to photosynthetic yield'
    ],
    equipmentList: ['Submerged Pondweed Sprig (Elodea/Cabomba)', 'Graduated Inverted Test Tube', '100W Adjustable Halogen Lamp', '1% NaHCO₃ Solution'],
    safetyNotes: [
      'Keep electrical lamp cords and plugs dry and away from the water beaker; place a heat-sink water bath between hot halogen lamps and the specimen.',
      'Allow a halogen lamp to cool before touching or repositioning its housing.'
    ],
    commonMisconceptions: [
      {
        misconception: 'Bubbles come out faster simply because the water gets warmer from the lamp.',
        correction: 'While temperature affects enzyme kinetics, controlling heat shows that light intensity (1/d²) drives the light-dependent reactions until another factor limits the rate.'
      },
      {
        misconception: 'Adding sodium bicarbonate directly adds oxygen bubbles to the water.',
        correction: 'NaHCO₃ supplies dissolved CO₂ / HCO₃⁻ for the Calvin cycle; oxygen is released by water photolysis during photosynthesis.'
      }
    ],
    instructions: ['Position lamp at distances from 10cm to 60cm', 'Count oxygen bubble release per minute', 'Plot distance vs bubble rate'],
    questions: [
      {
        id: 'photosynthesis-q1',
        question: 'A lamp is moved farther from pondweed. Which change best explains the usual fall in photosynthesis rate?',
        options: [
          'Light intensity at the plant decreases with distance',
          'The plant receives more carbon dioxide from the lamp',
          'The water becomes more concentrated in oxygen',
          'The lamp removes chlorophyll from the leaves'
        ],
        correctIndex: 0,
        explanation: 'Increasing the lamp distance reduces the light intensity reaching the plant, so light can become a limiting factor.'
      },
      {
        id: 'photosynthesis-q2',
        question: 'If the lamp distance is doubled, what happens approximately to light intensity at the plant?',
        options: ['It doubles', 'It halves', 'It falls to one quarter', 'It remains unchanged'],
        correctIndex: 2,
        explanation: 'For a point source, intensity approximately follows the inverse-square relationship: I ∝ 1/d².'
      },
      {
        id: 'photosynthesis-q3',
        question: 'Why might adding sodium bicarbonate initially increase oxygen production?',
        options: [
          'It supplies dissolved carbon dioxide for photosynthesis',
          'It directly supplies oxygen bubbles',
          'It increases the lamp’s electrical power',
          'It removes the plant’s need for light'
        ],
        correctIndex: 0,
        explanation: 'Sodium bicarbonate increases available dissolved inorganic carbon, which can relieve carbon dioxide limitation.'
      },
      {
        id: 'photosynthesis-q4',
        question: 'Why can increasing light intensity stop increasing the photosynthesis rate at higher levels?',
        options: [
          'The plant has used up all its chlorophyll',
          'Another factor, such as carbon dioxide or temperature, becomes limiting',
          'Light cannot reach water',
          'Oxygen prevents all further photosynthesis'
        ],
        correctIndex: 1,
        explanation: 'Once light is no longer the limiting factor, another requirement can limit the rate; the response reaches a plateau.'
      }
    ],
    xpReward: 140
  }
];

export const INITIAL_OFFLINE_PACKAGES: OfflinePackage[] = [
  {
    id: 'pack-phys',
    title: 'Physics Core Simulator (Ohm, Projectiles, Optics)',
    subject: 'physics',
    sizeMb: 14.2,
    isDownloaded: true,
    experimentsCount: 3,
    lastUpdated: '2026-10-25'
  },
  {
    id: 'pack-chem',
    title: 'Chemistry Laboratory Pack (Titration, Reactions, Electrolysis)',
    subject: 'chemistry',
    sizeMb: 18.6,
    isDownloaded: true,
    experimentsCount: 3,
    lastUpdated: '2026-10-24'
  },
  {
    id: 'pack-bio',
    title: 'Biology 3D Cytology & Virtual Microscope Models',
    subject: 'biology',
    sizeMb: 24.8,
    isDownloaded: false,
    experimentsCount: 3,
    lastUpdated: '2026-10-28'
  }
];
