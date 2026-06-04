export interface ScData {
  id: string;
  cat: string;
  icon: string;
  name: string;
  detail: string;
}

export interface MeceData {
  cats: string[];
  leaves: Record<string, string[]>;
}

export interface IdeaItem {
  n: string;
  e: number | null;
  f: number | null;
}

export interface EvidenceItem {
  text: string;
  done: boolean;
}

export interface StakeholderItem {
  dept: string;
  icon: string;
  concern: string;
  logic: string;
}

export interface ConstraintItem {
  icon: string;
  type: string;
  body: string;
}

export interface ActionItem {
  ph: "short" | "mid" | "long";
  pl: string;
  task: string;
  owner: string;
  due: string;
  kpi: string;
}

export interface GroupState {
  groupCode: string;
  currentStep: number;
  scenarioId: string | null;
  customTxt: string;
  lastUpdated: string;
  stepOutputs: Record<number, string>;
  
  // Step 1: Definition
  s1asis: string;
  s1tobe: string;
  s1gap: string;
  s1persona: string;
  s1collab: string;
  s1why_persona: string;
  s1impact: string;
  s1risk: string;
  s1priority: string;
  s1final: string;
  s1score: {
    quant: number;
    persona: number;
    priority: number;
  } | null;
  s1feedback: {
    quant: string;
    persona: string;
    priority: string;
  } | null;
  s1totalScore: number;

  // Step 2: MECE
  meceData: MeceData;
  s2extra: string;
  selectedKeyCause: string;

  // Step 3: 5Why
  whyChain: string[];

  // Step 4: Ideas / Brainstorming
  ideas: IdeaItem[];
  selectedRanks: Record<number, number>; // rank (1,2,3) -> idea index

  // Step 5: Evidence
  evidence: EvidenceItem[];

  // Step 6: Stakeholders
  stakeholders: StakeholderItem[];

  // Step 7: Constraints
  constraints: ConstraintItem[];

  // Step 8: Actions
  actions: ActionItem[];

  // Step 9: Concept
  suggestedKeywords: string[];
  pickedKeywords: string[];
  slogan: string;
  catchPhrase: string;
}

export interface AdminGroupSummary {
  groupCode: string;
  currentStep: number;
  lastUpdated: string;
  probDef: string;
  solution: string;
}
