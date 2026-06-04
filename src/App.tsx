import { useState, useEffect } from "react";
import { 
  Users, RefreshCw, LogOut, CheckCircle, AlertTriangle, XCircle, 
  Sparkles, ChevronRight, ChevronLeft, Printer, Copy, FileText, 
  Layers, Search, ShieldCheck, CornerRightDown, Landmark, ShieldAlert,
  ArrowRight
} from "lucide-react";
import { SCENARIOS, PRESETS, MECE_FRAMES, FEEDBACK_MSGS } from "./data";
import { GroupState, MeceData, IdeaItem, EvidenceItem, StakeholderItem, ConstraintItem, ActionItem, AdminGroupSummary } from "./types";

const INITIAL_STATE = (code: string): GroupState => ({
  groupCode: code,
  currentStep: 1,
  scenarioId: null,
  customTxt: "",
  lastUpdated: new Date().toISOString(),
  stepOutputs: {},
  s1asis: "",
  s1tobe: "",
  s1gap: "",
  s1persona: "",
  s1collab: "",
  s1why_persona: "",
  s1impact: "",
  s1risk: "",
  s1priority: "",
  s1final: "",
  s1score: null,
  s1feedback: null,
  s1totalScore: 0,
  meceData: { cats: [], leaves: {} },
  s2extra: "",
  selectedKeyCause: "",
  whyChain: ["", "", "", "", ""],
  ideas: [],
  selectedRanks: { 1: -1, 2: -1, 3: -1 },
  evidence: [],
  stakeholders: [],
  constraints: [
    { icon: "💰", type: "예산", body: "초기 실행 자금 및 멘토링 예산 등의 확보가 요구됨." },
    { icon: "⏰", type: "기간", body: "파일럿 추진 및 조기 효과 검증을 위한 1~3개월 한도 기간 확보." },
    { icon: "📜", type: "규정·승인", body: "사내 HR 가이드라인 준수 및 경영진 승인 절차 검토 필요." },
    { icon: "🔧", type: "기술·역량", body: "담당자 소통 스킬 격차 해결을 위한 세부 가이드북 배포 필요." }
  ],
  actions: [],
  suggestedKeywords: [],
  pickedKeywords: [],
  slogan: "",
  catchPhrase: ""
});

export default function App() {
  // Authentication & Lobby States
  const [lobbyCode, setLobbyCode] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [authRole, setAuthRole] = useState<"guest" | "student" | "admin">("guest");
  const [currentGroupCode, setCurrentGroupCode] = useState("");
  const [activeTab, setActiveTab] = useState<"student" | "admin">("student");
  const [lobbyError, setLobbyError] = useState("");

  // Student Workplace States
  const [state, setState] = useState<GroupState>(INITIAL_STATE(""));
  const [selectedScenarioId, setSelectedScenarioId] = useState<string | null>(null);
  const [selectedFrameId, setSelectedFrameId] = useState("F01");
  const [customIdeaInput, setCustomIdeaInput] = useState("");
  const [customEvidenceInput, setCustomEvidenceInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [isS1Collapsed, setIsS1Collapsed] = useState(false);

  // Admin Dashboard States
  const [adminSummaries, setAdminSummaries] = useState<AdminGroupSummary[]>([]);
  const [adminSyncTime, setAdminSyncTime] = useState("");
  const [selectedGroupDetail, setSelectedGroupDetail] = useState<GroupState | null>(null);

  // Global UI Notifications
  const [toast, setToast] = useState<{ show: boolean; title: string; msg: string }>({
    show: false,
    title: "",
    msg: ""
  });

  // Allowed groups preset
  const ALLOWED_CODES = ["1조", "2조", "3조", "4조", "5조", "6조", "7조", "8조"];

  // Show customized toasts
  const triggerToast = (step: number) => {
    setToast({
      show: true,
      title: `STEP ${String(step).padStart(2, "0")} 수립 완료 ✓`,
      msg: FEEDBACK_MSGS[step - 1]
    });
    setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 4000);
  };

  // Sync state with server JSON files
  const fetchGroupState = async (code: string) => {
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(code)}`);
      const body = await res.json();
      if (body.success && body.state) {
        setState(body.state);
        setSelectedScenarioId(body.state.scenarioId);
      } else {
        const fresh = INITIAL_STATE(code);
        setState(fresh);
        setSelectedScenarioId(null);
      }
    } catch (err) {
      console.error("Error loading state:", err);
    }
  };

  const saveGroupState = async (updatedState: GroupState) => {
    if (!updatedState.groupCode) return;
    try {
      await fetch(`/api/groups/${encodeURIComponent(updatedState.groupCode)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedState)
      });
    } catch (err) {
      console.error("Error saving state:", err);
    }
  };

  // Fetch admin states
  const loadAdminAllGroups = async () => {
    try {
      const res = await fetch("/api/groups");
      const body = await res.json();
      if (body.success) {
        setAdminSummaries(body.summaries);
        setAdminSyncTime(new Date().toLocaleTimeString("ko-KR"));
      }
    } catch (err) {
      console.error("Error syncing admin summaries:", err);
    }
  };

  const loadGroupDetailForAdmin = async (code: string) => {
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(code)}`);
      const body = await res.json();
      if (body.success && body.state) {
        setSelectedGroupDetail(body.state);
      }
    } catch (err) {
      console.error("Error loading group details:", err);
    }
  };

  // Entry functions
  const handleStudentJoin = async () => {
    const code = lobbyCode.trim();
    if (!code) {
      setLobbyError("조 코드를 입력하세요.");
      return;
    }
    if (!ALLOWED_CODES.includes(code)) {
      setLobbyError("유효하지 않은 조 코드입니다. (1조~8조 입력 가능)");
      return;
    }
    setLobbyError("");
    setCurrentGroupCode(code);
    setAuthRole("student");
    await fetchGroupState(code);
  };

  const handleAdminLogin = () => {
    if (adminPassword === "gam2026") {
      setLobbyError("");
      setAuthRole("admin");
      loadAdminAllGroups();
    } else {
      setLobbyError("비밀번호가 일바르지 않습니다.");
    }
  };

  // Student interactive mechanics
  const selectScenario = (id: string) => {
    setSelectedScenarioId(id);
    const updated = { ...state, scenarioId: id };
    if (id !== "CUSTOM" && PRESETS[id]) {
      const p = PRESETS[id];
      updated.s1asis = p.asis;
      updated.s1tobe = p.tobe;
      updated.s1gap = p.gap;
      updated.s1persona = p.persona;
      updated.s1collab = p.collab;
      updated.s1why_persona = p.why_persona;
      updated.s1impact = p.impact;
      updated.s1risk = p.risk;
      updated.s1priority = p.priority;
    } else {
      updated.sasis = "";
      updated.s1tobe = "";
      updated.s1gap = "";
      updated.s1persona = "";
      updated.s1collab = "";
      updated.s1why_persona = "";
      updated.s1impact = "";
      updated.s1risk = "";
      updated.s1priority = "";
      updated.s1final = "";
    }
    setState(updated);
    saveGroupState(updated);
  };

  // Call Gemini proxy server endpoint
  const runAIAnalysis = async (stepNum: number) => {
    let payload: any = {};
    if (stepNum === 1) {
      payload = {
        asis: state.s1asis,
        tobe: state.s1tobe,
        gap: state.s1gap,
        persona: state.s1persona,
        collab: state.s1collab,
        why_persona: state.s1why_persona,
        impact: state.s1impact,
        risk: state.s1risk,
        priority: state.s1priority,
      };
    } else if (stepNum === 2) {
      payload = {
        problem: state.s1final || state.s1gap || "신입사원 이탈 증가 해결책",
        frame: MECE_FRAMES.find((f) => f.id === selectedFrameId)?.name || "일반"
      };
    } else if (stepNum === 3) {
      payload = { focus: state.selectedKeyCause || state.s1final || "핵심 현상의 반복" };
    } else if (stepNum === 4) {
      payload = { rootCause: state.whyChain[4] || state.selectedKeyCause || "시스템 구조 결여" };
    } else if (stepNum === 5) {
      const selectedSols = [state.s4sol1, state.s4sol2, state.s4sol3].filter(Boolean).join(" / ");
      payload = {
        solution: selectedSols || "참여형 온보딩 프로그램 도입",
        rootCause: state.whyChain[4] || "근본 원인 피드백",
        problem: state.s1final || state.s1gap || "문제점 검증"
      };
    } else if (stepNum === 6) {
      payload = {
        persona: state.s1persona || "담당 부서",
        collab: state.s1collab || "협력 팀",
        solution: [state.s4sol1, state.s4sol2, state.s4sol3].filter(Boolean).join(" 및 ") || "핵심 과제 집행",
        extra: state.s2extra || ""
      };
    } else if (stepNum === 7) {
      payload = {
        solution: [state.s4sol1, state.s4sol2, state.s4sol3].filter(Boolean).join(" 및 ") || "과제 이행",
        concern: state.s2extra || ""
      };
    } else if (stepNum === 8) {
      payload = {
        solution: [state.s4sol1, state.s4sol2, state.s4sol3].filter(Boolean).join(" 및 ") || "실행 방안 추진",
        period: "총 2개 분기 밀착 파일럿 실행망"
      };
    } else if (stepNum === 9) {
      payload = {
        solution: [state.s4sol1, state.s4sol2, state.s4sol3].filter(Boolean).join(" 및 "),
        direction: state.s1priority || ""
      };
    }

    setAiLoading(true);
    try {
      const res = await fetch("/api/gemini/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ step: stepNum, payload })
      });
      const result = await res.json();
      if (result.success && result.data) {
        let updated = { ...state };
        if (stepNum === 1) {
          updated.s1score = result.data.scores;
          updated.s1feedback = result.data.feedback;
          updated.s1totalScore = result.data.totalScore;
          updated.s1final = result.data.suggestedFinalDefinition;
          setIsS1Collapsed(true);
        } else if (stepNum === 2) {
          updated.meceData = result.data;
          // default picking first leaf
          const firstCat = result.data.cats[0];
          if (firstCat && result.data.leaves[firstCat]?.length) {
            updated.selectedKeyCause = result.data.leaves[firstCat][0];
          }
        } else if (stepNum === 3) {
          updated.whyChain = [
            result.data.why0 || "",
            result.data.why1 || "",
            result.data.why2 || "",
            result.data.why3 || "",
            result.data.why4 || ""
          ];
        } else if (stepNum === 4) {
          updated.ideas = result.data.ideas || [];
          updated.selectedRanks = { 1: -1, 2: -1, 3: -1 };
        } else if (stepNum === 5) {
          updated.evidence = (result.data.evidence || []).map((t: string) => ({ text: t, done: false }));
        } else if (stepNum === 6) {
          updated.stakeholders = result.data.stakeholders || [];
        } else if (stepNum === 7) {
          updated.constraints = result.data.constraints || [];
        } else if (stepNum === 8) {
          updated.actions = result.data.actions || [];
        } else if (stepNum === 9) {
          updated.suggestedKeywords = result.data.keywords || [];
          updated.slogan = result.data.slogan || "";
          updated.catchPhrase = result.data.catchPhrase || "";
        }
        
        setState(updated);
        saveGroupState(updated);
      }
    } catch (err) {
      console.error(`AI step ${stepNum} failed:`, err);
    } finally {
      setAiLoading(false);
    }
  };

  // Wizards steps modifiers
  const handleNextStep = () => {
    const current = state.currentStep;
    if (current === 1 && !state.s1final) {
      alert("AI 정의문 검증 후 확정된 문제 정의가 완성되어야 다음 단계 이동이 원활합니다.");
      return;
    }
    const nextVal = current + 1;
    const updated = { ...state, currentStep: nextVal };
    setState(updated);
    saveGroupState(updated);
    triggerToast(current);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handlePrevStep = () => {
    const prevVal = state.currentStep - 1;
    const updated = { ...state, currentStep: prevVal };
    setState(updated);
    saveGroupState(updated);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Adding Custom sub-items
  const addCustomIdea = () => {
    if (!customIdeaInput.trim()) return;
    const newItem: IdeaItem = { n: customIdeaInput.trim(), e: 5, f: 5 };
    const updated = { ...state, ideas: [...state.ideas, newItem] };
    setState(updated);
    saveGroupState(updated);
    setCustomIdeaInput("");
  };

  const addCustomEvidence = () => {
    if (!customEvidenceInput.trim()) return;
    const newItem: EvidenceItem = { text: customEvidenceInput.trim(), done: false };
    const updated = { ...state, evidence: [...state.evidence, newItem] };
    setState(updated);
    saveGroupState(updated);
    setCustomEvidenceInput("");
  };

  const selectSolveRank = (ideaIdx: number, rank: number) => {
    const updatedRanks = { ...state.selectedRanks };
    // toggle rank
    if (updatedRanks[rank] === ideaIdx) {
      updatedRanks[rank] = -1;
    } else {
      updatedRanks[rank] = ideaIdx;
    }

    let sloganSol1 = state.s4sol1;
    let sloganSol2 = state.s4sol2;
    let sloganSol3 = state.s4sol3;

    if (rank === 1) sloganSol1 = state.ideas[ideaIdx]?.n || "";
    if (rank === 2) sloganSol2 = state.ideas[ideaIdx]?.n || "";
    if (rank === 3) sloganSol3 = state.ideas[ideaIdx]?.n || "";

    const updated = { 
      ...state, 
      selectedRanks: updatedRanks,
      s4sol1: sloganSol1,
      s4sol2: sloganSol2,
      s4sol3: sloganSol3
    };
    setState(updated);
    saveGroupState(updated);
  };

  const handleResetWBSState = () => {
    if (confirm("새 분석을 장만하시겠습니까? 데이터가 실시간 초기화됩니다.")) {
      const fresh = INITIAL_STATE(currentGroupCode);
      setState(fresh);
      setSelectedScenarioId(null);
      saveGroupState(fresh);
    }
  };

  // Keyboard pickers
  const toggleKeyword = (kw: string) => {
    let picked = [...state.pickedKeywords];
    if (picked.includes(kw)) {
      picked = picked.filter((p) => p !== kw);
    } else {
      picked.push(kw);
    }
    const updated = { ...state, pickedKeywords: picked };
    setState(updated);
  };

  return (
    <div className="min-h-screen pb-20 bg-[#0F172A] text-slate-100 selection:bg-purple-500 selection:text-white">
      {/* ─── Global Toast Alert ─── */}
      {toast.show && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-[#1E293B] border border-slate-700/60 rounded-2xl p-4 max-w-md w-full shadow-2xl animate-bounce shadow-purple-500/10">
          <div className="text-sm font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent mb-1">
            {toast.title}
          </div>
          <div className="text-xs text-slate-400 leading-relaxed">{toast.msg}</div>
        </div>
      )}

      {/* ─── LOBBY / INITIAL PORTAL ─── */}
      {authRole === "guest" && (
        <div className="fixed inset-0 bg-[#0F172A] flex flex-col justify-center items-center p-4 z-50 overflow-y-auto">
          <div className="bg-[#1E293B] border border-slate-800/80 rounded-3xl p-8 max-w-md w-full shadow-2xl text-center space-y-6">
            <div>
              <div className="inline-block bg-gradient-to-r from-blue-400 via-purple-500 to-pink-500 bg-clip-text text-transparent text-xs font-bold tracking-widest uppercase mb-1">
                Problem-Solving Master
              </div>
              <h1 className="text-2xl font-black text-slate-100 tracking-tight">문제해결 프로세스 실습</h1>
              <p className="text-xs text-slate-400 mt-2">조 코드를 입력하거나 관리자로 입장해 실시간 기획을 수행하세요.</p>
            </div>

            <div className="flex bg-[#0D1B2E] border border-slate-800 rounded-xl p-1 mb-2">
              <button
                onClick={() => setActiveTab("student")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  activeTab === "student" ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                🎓 교육생 입장
              </button>
              <button
                onClick={() => setActiveTab("admin")}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  activeTab === "admin" ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                🔑 교육 운영팀 (Admin)
              </button>
            </div>

            {activeTab === "student" ? (
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="조 코드 입력 (예: 1조, 2조)"
                  value={lobbyCode}
                  onChange={(e) => setLobbyCode(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleStudentJoin()}
                  className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-4 py-3 text-sm text-center font-bold tracking-wide focus:border-blue-500 outline-none transition"
                />
                <button
                  onClick={handleStudentJoin}
                  className="w-full bg-gradient-to-r from-blue-500 to-purple-600 text-white font-bold py-3 px-4 rounded-xl text-sm shadow-md hover:opacity-90 transition active:scale-95"
                >
                  기획 워크스페이스 시작하기
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <input
                  type="password"
                  placeholder="관리 비밀번호 관리"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAdminLogin()}
                  className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-4 py-3 text-sm text-center font-bold tracking-wide focus:border-purple-500 outline-none transition"
                />
                <button
                  onClick={handleAdminLogin}
                  className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold py-3 px-4 rounded-xl text-sm shadow-md hover:opacity-90 transition active:scale-95"
                >
                  대시보드 실시간 로드
                </button>
              </div>
            )}

            {lobbyError && (
              <p className="text-xs text-red-400 font-bold bg-red-950/20 border border-red-900/30 py-2 rounded-xl">
                {lobbyError}
              </p>
            )}

            <div className="text-[10px] text-slate-500 pt-2 border-t border-slate-800">
              © 2026 GAM Consulting · 본 교육 시스템은 real-time Sync를 보장합니다.
            </div>
          </div>
        </div>
      )}

      {/* ─── ADMIN DASHBOARD VIEW ─── */}
      {authRole === "admin" && (
        <div className="max-w-6xl mx-auto p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="flex items-center gap-3">
              <div className="bg-purple-500/10 p-2.5 rounded-xl border border-purple-500/20 text-purple-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">📊 교육생 실시간 진척도 모니터링</h1>
                <p className="text-xs text-slate-400">GAM Consulting Problem-Solving Master 운영 관리자 전용</p>
              </div>
            </div>
            <div className="flex gap-2 self-start md:self-center">
              <button
                onClick={loadAdminAllGroups}
                className="flex items-center gap-2 bg-[#1E293B] hover:bg-slate-800 border border-slate-800 text-xs py-2 px-4 rounded-xl transition"
              >
                <RefreshCw className="w-4 h-4" /> 새로고침 ({adminSyncTime || "미동기"})
              </button>
              <button
                onClick={() => setAuthRole("guest")}
                className="flex items-center gap-2 bg-[#ef4444]/10 hover:bg-[#ef4444]/20 text-[#ef4444] border border-[#ef4444]/30 text-xs py-2 px-4 rounded-xl transition"
              >
                <LogOut className="w-4 h-4" /> 교육생 모드
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ALLOWED_CODES.map((code) => {
              const info = adminSummaries.find((s) => s.groupCode === code);
              const step = info ? info.currentStep : 0;
              const progressPct = step ? Math.round((step / 10) * 100) : 0;
              return (
                <div
                  key={code}
                  onClick={() => loadGroupDetailForAdmin(code)}
                  className="bg-[#1E293B] border border-slate-800/80 rounded-2xl p-5 hover:border-blue-500 cursor-pointer transition duration-300 group"
                >
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-bold text-slate-200 group-hover:text-blue-400 transition">{code}</span>
                    <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                      step >= 10 ? "bg-green-500/10 text-green-400" : step > 1 ? "bg-blue-500/10 text-blue-400" : "bg-slate-800 text-slate-500"
                    }`}>
                      {step ? `STEP ${step} / 10` : "미연결"}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mb-4">
                    <div className="h-full bg-gradient-to-r from-blue-500 to-purple-500" style={{ width: `${progressPct}%` }}></div>
                  </div>
                  <div className="text-xs space-y-2">
                    <div className="truncate text-slate-300">
                      <strong>GAP:</strong> {info?.probDef || "입력 전"}
                    </div>
                    {info?.solution && (
                      <div className="truncate text-[#10B981] font-semibold">
                        <strong>방안:</strong> {info.solution}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500 text-right pt-2 border-t border-slate-800/40">
                      최종 갱신: {info ? new Date(info.lastUpdated).toLocaleTimeString() : "기록없음"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Admin Group Details Modal */}
          {selectedGroupDetail && (
            <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex justify-center items-center p-4">
              <div className="bg-[#1E293B] border border-slate-800 rounded-3xl p-6 max-w-3xl w-full max-h-[85vh] overflow-y-auto space-y-6">
                <div className="flex justify-between items-center pb-4 border-b border-slate-800">
                  <h3 className="font-bold text-lg text-slate-200">👥 {selectedGroupDetail.groupCode} 실시간 완성안</h3>
                  <button onClick={() => setSelectedGroupDetail(null)} className="text-xs bg-slate-800 px-3 py-1.5 rounded-lg hover:bg-slate-700">✕ 닫기</button>
                </div>
                <div className="space-y-4 text-xs">
                  <div>
                    <h4 className="font-bold text-blue-400 mb-1">최종 문제 정의문 (Step 1)</h4>
                    <p className="bg-slate-900/60 p-3 rounded-lg leading-relaxed">{selectedGroupDetail.s1final || "분석 전"}</p>
                  </div>
                  {selectedGroupDetail.meceData?.cats?.length > 0 && (
                    <div>
                      <h4 className="font-bold text-purple-400 mb-1">MECE 원인 범주</h4>
                      <div className="grid grid-cols-3 gap-2">
                        {selectedGroupDetail.meceData.cats.map((cat, idx) => (
                          <div key={idx} className="bg-slate-900/40 p-2.5 rounded-lg">
                            <div className="font-bold text-[#8B5CF6] mb-1">{cat}</div>
                            <ul className="list-disc pl-3 text-[10px] text-slate-400 space-y-1">
                              {(selectedGroupDetail.meceData.leaves[cat] || []).map((l, lidx) => (
                                <li key={lidx}>{l}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {selectedGroupDetail.whyChain?.[4] && (
                    <div>
                      <h4 className="font-bold text-amber-500 mb-1">5Why 근본원인</h4>
                      <p className="bg-slate-900/60 p-3 rounded-lg leading-relaxed">{selectedGroupDetail.whyChain[4]}</p>
                    </div>
                  )}
                  {selectedGroupDetail.s4sol1 && (
                    <div>
                      <h4 className="font-bold text-emerald-500 mb-1">최우선 실행전략</h4>
                      <p className="bg-slate-900/60 p-3 rounded-lg font-bold leading-relaxed">{selectedGroupDetail.s4sol1}</p>
                    </div>
                  )}
                  {selectedGroupDetail.actions?.length > 0 && (
                    <div>
                      <h4 className="font-bold text-slate-300 mb-1">WBS 마일스톤 주요 태스크</h4>
                      <ul className="space-y-1 bg-slate-900/30 p-2.5 rounded-lg">
                        {selectedGroupDetail.actions.map((act, i) => (
                          <li key={i} className="flex justify-between border-b border-slate-800 pb-1 last:border-0">
                            <span>[{act.pl}] {act.task}</span>
                            <span className="text-slate-500">담당: {act.owner} ( {act.due} )</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── MAIN STUDENT WORKSPACE PANEL ─── */}
      {authRole === "student" && (
        <div>
          {/* Header */}
          <header className="sticky top-0 bg-white/95 backdrop-blur-md z-30 border-b border-slate-200 px-6 py-4 shadow-sm">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-sm flex items-center justify-center shrink-0">
                  <div className="w-4 h-4 border-2 border-white rotate-45"></div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900 tracking-tight hidden sm:inline">EDU_CORE SYSTEM v2.4</span>
                  <span className="bg-blue-50 border border-blue-200 text-blue-600 text-[11px] font-black rounded px-2.5 py-0.5 tracking-tight">
                    {currentGroupCode}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500">단계: <b className="text-blue-600 font-bold">{state.currentStep}</b> / 10</span>
                <button
                  onClick={() => setAuthRole("guest")}
                  className="bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-800 text-[11px] font-bold py-1.5 px-3 rounded transition-all"
                >
                  기획종료
                </button>
              </div>
            </div>
          </header>

          {/* Progress bar */}
          <div className="max-w-4xl mx-auto px-6 mt-4">
            <div className="flex gap-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className={`flex-grow h-full rounded transition-all duration-300 ${
                    i + 1 < state.currentStep ? "bg-blue-600" : i + 1 === state.currentStep ? "bg-slate-900 animate-pulse" : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 mt-2 font-bold tracking-tight uppercase">
              <span>01 문제정의</span>
              <span>05 증거탐색</span>
              <span>10 종합기획</span>
            </div>
          </div>

          <main className="max-w-4xl mx-auto p-6 space-y-6">

            {/* ══ STEP 1: 문제 정의 ══ */}
            {state.currentStep === 1 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-blue-400 font-black bg-blue-500/10 border border-blue-500/10 px-2.5 py-0.5 rounded-lg">STEP 01</span>
                  <h2 className="text-xl font-bold tracking-tight">현실의 상황에서 문제 정의하기</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    기업 경영에 필요한 문제 상황을 정의합니다. 객관적 사실 기반 수치, 담당할 주체(Persona), 그리고 최우선 의사결정을 관장할 근거를 작성해 최상의 문제점을 구성하십시오.
                  </p>
                </div>

                {/* Scenario select panel */}
                <div className="bg-[#1E293B] border border-slate-800/80 rounded-2xl p-5 space-y-4">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <Layers className="w-4 h-4 text-purple-400" /> 준비된 모범 수치 시나리오 선택
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {SCENARIOS.map((sc) => (
                      <div
                        key={sc.id}
                        onClick={() => selectScenario(sc.id)}
                        className={`bg-[#0D1B2E]/60 border rounded-xl p-3.5 cursor-pointer transition flex flex-col justify-between ${
                          selectedScenarioId === sc.id ? "border-blue-500 bg-blue-500/5 shadow-lg shadow-blue-500/5" : "border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <div>
                          <div className="text-base mb-1.5">{sc.icon}</div>
                          <div className="text-[12px] font-black tracking-tight text-slate-200">{sc.name}</div>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-2 line-clamp-2 leading-relaxed">{sc.detail}</p>
                      </div>
                    ))}
                  </div>

                  {selectedScenarioId === "CUSTOM" && (
                    <div className="pt-2 animate-fadeIn">
                      <label className="text-[11px] text-slate-400 block mb-1">우리팀의 실제 기획과제 직무입력</label>
                      <textarea
                        value={state.customTxt}
                        onChange={(e) => {
                          const updated = { ...state, customTxt: e.target.value, s1gap: e.target.value };
                          setState(updated);
                          saveGroupState(updated);
                        }}
                        placeholder="예: 영업기획팀 신규 회원수 하락, 전년 대비 18% 감소에 관련 비용 악화."
                        className="w-full bg-[#0D1B2E]/70 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none focus:border-blue-500 min-h-[90px]"
                      />
                    </div>
                  )}
                </div>

                {/* Main Step 1 Manual Inputs */}
                <div className="bg-[#1E293B] border border-slate-800/80 rounded-2xl p-5 space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                      📝 문제 정의용 구체 요소 입력
                    </div>
                    {state.s1score && (
                      <button
                        onClick={() => setIsS1Collapsed(!isS1Collapsed)}
                        className="text-[10px] bg-slate-800 px-3 py-1 rounded"
                      >
                        {isS1Collapsed ? "✏️ 입력 공간 확장" : "🔼 입력 공간 접기"}
                      </button>
                    )}
                  </div>

                  {!isS1Collapsed && (
                    <div className="space-y-6 animate-fadeIn">
                      {/* Section 1: GAP */}
                      <div className="space-y-3">
                        <div className="flex gap-2.5 items-center">
                          <span className="bg-blue-500/20 text-blue-400 font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center">1</span>
                          <span className="text-xs font-bold text-slate-300">정량화 격차 (GAP)</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">As-Is (현재)</label>
                            <input
                              type="text"
                              value={state.s1asis}
                              onChange={(e) => setState({ ...state, s1asis: e.target.value })}
                              placeholder="예: 글로벌 가입자 대비 결제 유저 0.8%"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">To-Be (목표)</label>
                            <input
                              type="text"
                              value={state.s1tobe}
                              onChange={(e) => setState({ ...state, s1tobe: e.target.value })}
                              placeholder="예: 결제 유저 5.0% 달성"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 block">격차 (Gap) 서술문 - 한 문장</label>
                          <textarea
                            value={state.s1gap}
                            onChange={(e) => setState({ ...state, s1gap: e.target.value })}
                            placeholder="예: 가량의 트래픽에도 불구하고 결제 전환율이 약 4.2%p 모회 대비 현저히 낮은 격차가 지속됨."
                            className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none min-h-[60px]"
                          />
                        </div>
                      </div>

                      {/* Section 2: Persona */}
                      <div className="space-y-3 pt-4 border-t border-slate-800/60">
                        <div className="flex gap-2.5 items-center">
                          <span className="bg-purple-500/20 text-purple-400 font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center">2</span>
                          <span className="text-xs font-bold text-slate-300">해결 주체 (Persona)</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">주 담당 부서/직책</label>
                            <input
                              type="text"
                              value={state.s1persona}
                              onChange={(e) => setState({ ...state, s1persona: e.target.value })}
                              placeholder="예: 글로벌 트래픽 총괄 과장"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">공조/유관 과제 조직</label>
                            <input
                              type="text"
                              value={state.s1collab}
                              onChange={(e) => setState({ ...state, s1collab: e.target.value })}
                              placeholder="예: 데이터 분석팀, 프론트 서비스개발팀"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 block">이 주체가 해결에 가장 적합한 이유</label>
                          <textarea
                            value={state.s1why_persona}
                            onChange={(e) => setState({ ...state, s1why_persona: e.target.value })}
                            placeholder="예: 실시간 트레이닝 수집권과 BM 변경 추진의 전적인 전결 권한이 있기 때문."
                            className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none min-h-[60px]"
                          />
                        </div>
                      </div>

                      {/* Section 3: Priority */}
                      <div className="space-y-3 pt-4 border-t border-slate-800/60">
                        <div className="flex gap-2.5 items-center">
                          <span className="bg-amber-500/20 text-amber-400 font-bold text-[10px] w-5 h-5 rounded-full flex items-center justify-center">3</span>
                          <span className="text-xs font-bold text-slate-300">정당성 & 기대가치 (Priority)</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">기대되는 정량 편익</label>
                            <input
                              type="text"
                              value={state.s1impact}
                              onChange={(e) => setState({ ...state, s1impact: e.target.value })}
                              placeholder="예: 5% 도달 시 결제 매출 월 1.5억 추가 확보"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] text-slate-500 block">방치 시 발생할 명백한 장기 리스크</label>
                            <input
                              type="text"
                              value={state.s1risk}
                              onChange={(e) => setState({ ...state, s1risk: e.target.value })}
                              placeholder="예: 트래픽 마케팅 한계 및 지속적 회원 인입 기회비용 공수 소모"
                              className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] text-slate-500 block font-bold text-yellow-500">왜 다른 일보다 "지금" 인가?</label>
                          <textarea
                            value={state.s1priority}
                            onChange={(e) => setState({ ...state, s1priority: e.target.value })}
                            placeholder="예: 이번 분기 해외 주요 마케팅 캠페인이 집행되므로 격차 보정이 없으면 유입 비용이 영구 손상됩니다."
                            className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:border-blue-500 outline-none min-h-[60px]"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  onClick={() => runAIAnalysis(1)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50 hover:brightness-110 active:scale-95 transition"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300 animate-spin" />
                  {aiLoading ? "Gemini가 수치화 및 명확도를 세부 진단하는 중..." : "AI 문제 정의 정밀 분석 및 정제"}
                </button>

                {/* Step 1 Analysis Output View */}
                {state.s1score && (
                  <div className="bg-[#1E293B] border border-blue-500/20 rounded-2xl p-6.5 space-y-6 animate-slideUp">
                    <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
                      <div className="bg-blue-500/10 text-blue-400 p-1.5 rounded-lg border border-blue-500/10">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <span className="font-extrabold tracking-tight text-slate-200">🤖 Gemini 원장 진단 보고서 (완성도: {state.s1totalScore || 85}%)</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Sub analysis 1 */}
                      <div className="bg-[#0D1B2E]/60 border border-slate-800/80 rounded-xl p-4.5 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-slate-400">① 수치 정량성</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            state.s1score.quant === 2 ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"
                          }`}>{state.s1score.quant === 2 ? "검증 완료" : "보완 한점"}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{state.s1feedback?.quant}</p>
                      </div>

                      {/* Sub analysis 2 */}
                      <div className="bg-[#0D1B2E]/60 border border-slate-800/80 rounded-xl p-4.5 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-slate-400">② 주체 명확도</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            state.s1score.persona === 2 ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"
                          }`}>{state.s1score.persona === 2 ? "검증 완료" : "보완 요망"}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{state.s1feedback?.persona}</p>
                      </div>

                      {/* Sub analysis 3 */}
                      <div className="bg-[#0D1B2E]/60 border border-slate-800/80 rounded-xl p-4.5 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold text-slate-400">③ 중대 우선순위</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            state.s1score.priority === 2 ? "bg-green-500/10 text-green-400" : "bg-yellow-500/10 text-yellow-400"
                          }`}>{state.s1score.priority === 2 ? "검증 완료" : "점검 권유"}</span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{state.s1feedback?.priority}</p>
                      </div>
                    </div>

                    <div className="bg-blue-500/5 border border-blue-500/20 rounded-xl p-4.5 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-blue-400">
                        <CheckCircle className="w-4 h-4" /> 기획 본부용 최종 정의 수립안 (최종 수정가능)
                      </div>
                      <textarea
                        value={state.s1final}
                        onChange={(e) => setState({ ...state, s1final: e.target.value })}
                        className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg p-3 text-xs leading-relaxed outline-none focus:border-blue-500 min-h-[80px]"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 2: MECE ══ */}
            {state.currentStep === 2 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-purple-400 font-black bg-purple-500/10 border border-purple-500/10 px-2.5 py-0.5 rounded-lg">STEP 02</span>
                  <h2 className="text-xl font-bold tracking-tight">원인분류 (MECE Tree Analysis)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    구조화된 사내 문제 진단을 위해 MECE 트리 분류를 구성하십시오. 특정 프레임워크를 지정하면 원인을 입체적으로 쪼개어 세부 누락 요소를 걸러낼 수 있습니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-3">
                  <label className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block">기준 문제 상황</label>
                  <p className="text-xs bg-[#0D1B2E] p-3 rounded-xl border border-slate-800 leading-relaxed">{state.s1final}</p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <label className="text-xs font-black text-slate-400 block">MECE 분류 프레임워크 지정</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    {MECE_FRAMES.map((frm) => (
                      <div
                        key={frm.id}
                        onClick={() => setSelectedFrameId(frm.id)}
                        className={`bg-[#0D1B2E]/60 border rounded-xl p-3 cursor-pointer transition ${
                          selectedFrameId === frm.id ? "border-purple-500 bg-purple-500/5" : "border-slate-800 hover:border-slate-700"
                        }`}
                      >
                        <div className="text-[11px] font-black text-slate-200">{frm.name}</div>
                        <div className="text-[9px] text-slate-500 mt-2">{frm.use}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => runAIAnalysis(2)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-purple-500 to-indigo-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "MECE 트리 구조를 생성하는 중..." : "AI 가이드 기반 원인 트리 생성"}
                </button>

                {state.meceData && state.meceData.cats?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-6 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800 flex items-center gap-2">
                       🔍 MECE 트리 구조 상세 분석 (수정 가능)
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {state.meceData.cats.map((cat, catIdx) => (
                        <div key={catIdx} className="bg-[#0D1B2E]/80 border border-slate-800 rounded-xl p-4.5 space-y-3.5">
                          <input
                            type="text"
                            value={cat}
                            onChange={(e) => {
                              const newCats = [...state.meceData.cats];
                              newCats[catIdx] = e.target.value;
                              const leavesCopy = { ...state.meceData.leaves };
                              leavesCopy[e.target.value] = leavesCopy[cat];
                              delete leavesCopy[cat];
                              setState({ ...state, meceData: { cats: newCats, leaves: leavesCopy } });
                            }}
                            className="bg-[#1E293B] text-slate-200 border border-slate-800 font-bold text-xs px-2.5 py-1.5 rounded w-full outline-none focus:border-purple-500"
                          />
                          <div className="space-y-2">
                            {(state.meceData.leaves[cat] || []).map((leaf, leafIdx) => (
                              <div key={leafIdx} className="flex gap-2 items-center">
                                <input
                                  type="text"
                                  value={leaf}
                                  onChange={(e) => {
                                    const leavesCopy = { ...state.meceData.leaves };
                                    leavesCopy[cat][leafIdx] = e.target.value;
                                    setState({ ...state, meceData: { ...state.meceData, leaves: leavesCopy } });
                                  }}
                                  className="w-full bg-transparent border-b border-slate-800 text-[11px] p-1 text-slate-300 outline-none focus:border-purple-500"
                                />
                                <button
                                  onClick={() => {
                                    const leavesCopy = { ...state.meceData.leaves };
                                    leavesCopy[cat] = leavesCopy[cat].filter((_, lIdx) => lIdx !== leafIdx);
                                    setState({ ...state, meceData: { ...state.meceData, leaves: leavesCopy } });
                                  }}
                                  className="text-slate-600 hover:text-red-400 text-xs px-1"
                                >
                                  ✕
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => {
                                const leavesCopy = { ...state.meceData.leaves };
                                if (!leavesCopy[cat]) leavesCopy[cat] = [];
                                leavesCopy[cat].push("새 원인 항목");
                                setState({ ...state, meceData: { ...state.meceData, leaves: leavesCopy } });
                              }}
                              className="text-[9px] text-purple-400 hover:underline pt-1"
                            >
                              + 원인 추가
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-purple-950/15 border border-purple-500/20 rounded-xl p-4.5 space-y-4">
                      <div className="text-xs font-bold text-purple-300 flex items-center gap-1.5">
                        <CornerRightDown className="w-4 h-4" /> 🎯 5Why 세력 탐색용 '핵심 원인' 1개 지정
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {state.meceData.cats.flatMap((c) => state.meceData.leaves[c] || []).map((v, i) => (
                          <span
                            key={i}
                            onClick={() => setState({ ...state, selectedKeyCause: v })}
                            className={`cursor-pointer text-[10px] py-1.5 px-3 rounded-full border transition-all ${
                              state.selectedKeyCause === v
                                ? "bg-purple-600/25 border-purple-400 text-purple-200 font-extrabold shadow-md"
                                : "bg-slate-900/50 border-slate-800 text-slate-400 hover:border-slate-700"
                            }`}
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                      <div className="pt-2">
                        <input
                          type="text"
                          value={state.selectedKeyCause}
                          onChange={(e) => setState({ ...state, selectedKeyCause: e.target.value })}
                          placeholder="원인을 위 칩에서 선택하거나 검색하여 직접 편집하세요."
                          className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 3: 5Why ══ */}
            {state.currentStep === 3 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-amber-400 font-black bg-amber-500/10 border border-amber-500/10 px-2.5 py-0.5 rounded-lg">STEP 03</span>
                  <h2 className="text-xl font-bold tracking-tight">핵심원인 추적 (5 Why)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    선택한 원인에 대해 "왜?"를 5회 연속적으로 구조 분석해 표면적 증상이 아닌 시스템 규정과 보상의 본질에 얽힌 근본 요소를 확보해냅니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-2">
                  <label className="text-[10px] text-slate-500 font-bold tracking-wider uppercase block">분석할 심층 지표 원인</label>
                  <textarea
                    value={state.selectedKeyCause}
                    onChange={(e) => setState({ ...state, selectedKeyCause: e.target.value })}
                    className="w-full bg-[#0D1B2E] border border-slate-800 rounded-lg p-2.5 text-xs text-slate-100 font-semibold outline-none focus:border-amber-500"
                  />
                </div>

                <button
                  onClick={() => runAIAnalysis(3)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-amber-500 to-orange-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "Gemini가 인과관계를 입증 체인을 푸는 중..." : "AI 5Why 논리추적 탐색 가동"}
                </button>

                {state.whyChain[0] && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-6.5 space-y-6 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800">
                      🎯 실증적 5Why 체인 (세부수정 가능)
                    </div>

                    <div className="flex flex-col gap-3">
                      {state.whyChain.map((whyVal, idx) => (
                        <div key={idx} className="space-y-2">
                          <div className={`p-4 rounded-2xl border ${
                            idx === 0 
                              ? "bg-blue-500/5 border-blue-500/20" 
                              : idx === 4 
                                ? "bg-green-500/5 border-green-500/35" 
                                : "bg-[#0D1B2E] border-slate-800"
                          }`}>
                            <div className="text-[10px] font-black tracking-widest text-slate-400 uppercase mb-1.5 flex items-center gap-1.5">
                              {idx === 0 ? "현상 (Why 0)" : idx === 4 ? "🚨 근본 원인 (이 부조리의 최종)" : `Why ${idx}`}
                            </div>
                            <input
                              type="text"
                              value={whyVal}
                              onChange={(e) => {
                                const newChain = [...state.whyChain];
                                newChain[idx] = e.target.value;
                                setState({ ...state, whyChain: newChain });
                              }}
                              className="w-full bg-transparent font-medium text-xs text-slate-100 outline-none"
                            />
                          </div>

                          {idx < 4 && (
                            <div className="flex justify-center py-1">
                              <ArrowRight className="w-4 h-4 text-slate-700 rotate-90" />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 4: 브레인스토밍 해결대안 ══ */}
            {state.currentStep === 4 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-emerald-400 font-black bg-emerald-500/10 border border-emerald-500/10 px-2.5 py-0.5 rounded-lg">STEP 04</span>
                  <h2 className="text-xl font-bold tracking-tight">우선순위 해결방안 필터링 (Brainstorming)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    도출한 근본 원인에 맞춘 기획 아이디어를 수집합니다. 효과와 실현성을 기반으로 2x2 매트릭스에 매핑하여, 최우선 선정 실행방안 3개 순위를 확정하십시오.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-2">
                  <label className="text-[10px] text-slate-500 font-bold tracking-wider uppercase block">합의된 근본 원인</label>
                  <p className="text-xs bg-[#0D1B2E]/80 p-3 rounded-xl border border-slate-800 leading-relaxed">{state.whyChain[4]}</p>
                </div>

                <button
                  onClick={() => runAIAnalysis(4)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-emerald-500 to-teal-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "동시다각 솔루션을 정렬해 내는 중..." : "AI 브레인스토밍 및 매트릭스 책정"}
                </button>

                {state.ideas?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-6 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800">
                      💡 아이디어 우선도 점수 책정 (총 최대 3개 순위 지정)
                    </div>

                    <div className="space-y-3">
                      {state.ideas.map((idea, idx) => {
                        const isRank1 = state.selectedRanks[1] === idx;
                        const isRank2 = state.selectedRanks[2] === idx;
                        const isRank3 = state.selectedRanks[3] === idx;
                        return (
                          <div key={idx} className="bg-[#0D1B2E]/60 border border-slate-800/80 rounded-xl p-4 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                            <div className="flex gap-3.5 items-start">
                              <span className="bg-slate-800 border border-slate-800 text-slate-400 text-xs font-black w-6 h-6 rounded-full flex items-center justify-center shrink-0">{idx + 1}</span>
                              <div>
                                <span className="text-xs font-semibold text-slate-200 block">{idea.n}</span>
                              </div>
                            </div>
                            
                            <div className="flex gap-3 items-center w-full md:w-auto mt-2 md:mt-0 justify-end">
                              <div className="flex gap-2">
                                <button
                                  onClick={() => selectSolveRank(idx, 1)}
                                  className={`text-[10px] px-3 py-1.5 rounded-lg border transition ${
                                    isRank1 ? "bg-green-600/20 border-green-500 text-green-400 font-bold" : "bg-slate-900 text-slate-500 border-slate-800 hover:border-slate-700"
                                  }`}
                                >
                                  {isRank1 ? "1순위 선정 ✓" : "1순위"}
                                </button>
                                <button
                                  onClick={() => selectSolveRank(idx, 2)}
                                  className={`text-[10px] px-3 py-1.5 rounded-lg border transition ${
                                    isRank2 ? "bg-blue-600/20 border-blue-500 text-blue-400 font-bold" : "bg-slate-900 text-slate-500 border-slate-800 hover:border-slate-700"
                                  }`}
                                >
                                  {isRank2 ? "2순위 선정 ✓" : "2순위"}
                                </button>
                                <button
                                  onClick={() => selectSolveRank(idx, 3)}
                                  className={`text-[10px] px-3 py-1.5 rounded-lg border transition ${
                                    isRank3 ? "bg-purple-600/20 border-purple-500 text-purple-400 font-bold" : "bg-slate-900 text-slate-500 border-slate-800 hover:border-slate-700"
                                  }`}
                                >
                                  {isRank3 ? "3순위 선정 ✓" : "3순위"}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="p-4 border border-slate-800 rounded-xl bg-slate-900/40 space-y-3">
                      <div className="flex gap-2 text-xs font-bold text-slate-400">우선순위 요약 배정 현황</div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-[#0D1B2E] p-3 rounded-lg border border-green-500/20">
                          <span className="text-[9px] text-green-400 block mb-1">🥇 최우선 실행방안 (1순위)</span>
                          <input
                            type="text"
                            value={state.s4sol1}
                            onChange={(e) => setState({ ...state, s4sol1: e.target.value })}
                            className="bg-transparent text-xs text-slate-100 font-bold w-full outline-none"
                          />
                        </div>
                        <div className="bg-[#0D1B2E] p-3 rounded-lg border border-blue-500/20">
                          <span className="text-[9px] text-blue-400 block mb-1">🥈 보조 보안대안 (2순위)</span>
                          <input
                            type="text"
                            value={state.s4sol2}
                            onChange={(e) => setState({ ...state, s4sol2: e.target.value })}
                            className="bg-transparent text-xs text-slate-100 font-bold w-full outline-none"
                          />
                        </div>
                        <div className="bg-[#0D1B2E] p-3 rounded-lg border border-purple-500/20">
                          <span className="text-[9px] text-purple-400 block mb-1">🥉 중장기 검토전략 (3순위)</span>
                          <input
                            type="text"
                            value={state.s4sol3}
                            onChange={(e) => setState({ ...state, s4sol3: e.target.value })}
                            className="bg-transparent text-xs text-slate-100 font-bold w-full outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 5: 증거 검증 탐색 ══ */}
            {state.currentStep === 5 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-teal-400 font-black bg-teal-500/10 border border-teal-500/10 px-2.5 py-0.5 rounded-lg">STEP 05</span>
                  <h2 className="text-xl font-bold tracking-tight">수소문 증거 수집 계획 (Evidence Verification)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    선정한 최적 해결책을 증명하고 타당성을 확보하기 위해 수집해야 할 정량지표 지표와 심층 인터뷰 등 5대 증거 수집 활동을 수행하고 파악합니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-2">
                  <label className="text-[10px] text-slate-500 font-bold tracking-wider uppercase block">수립된 최우선 과제</label>
                  <p className="text-xs bg-[#0D1B2E]/80 p-3 rounded-xl border border-slate-800 font-bold text-teal-400 leading-relaxed">{state.s4sol1}</p>
                </div>

                <button
                  onClick={() => runAIAnalysis(5)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-teal-500 to-cyan-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "기획의 수소문 증거 체크리스트를 정립하는 중..." : "AI 실증 증거 리포트 생성"}
                </button>

                {state.evidence?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-5 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800 flex justify-between items-center">
                      <span>🔗 타당성 증명 데이터 체크리스트 (수집 후 체크)</span>
                    </div>

                    <div className="space-y-3">
                      {state.evidence.map((ev, i) => (
                        <div key={i} className="flex gap-4 items-center bg-[#0D1B2E] p-4 rounded-xl border border-slate-800/80">
                          <input
                            type="checkbox"
                            checked={ev.done}
                            onChange={(e) => {
                              const copy = [...state.evidence];
                              copy[i].done = e.target.checked;
                              setState({ ...state, evidence: copy });
                            }}
                            className="w-4 h-4 text-purple-600 border-slate-800 bg-slate-900 rounded focus:ring-purple-500 shrink-0"
                          />
                          <input
                            type="text"
                            value={ev.text}
                            onChange={(e) => {
                              const copy = [...state.evidence];
                              copy[i].text = e.target.value;
                              setState({ ...state, evidence: copy });
                            }}
                            className={`flex-grow bg-transparent text-xs text-slate-200 outline-none ${
                              ev.done ? "line-through text-slate-500" : ""
                            }`}
                          />
                        </div>
                      ))}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="직접 검증 계획 추가수립"
                        value={customEvidenceInput}
                        onChange={(e) => setCustomEvidenceInput(e.target.value)}
                        className="flex-grow bg-[#0D1B2E] border border-slate-800 px-3.5 py-2 rounded-xl text-xs outline-none focus:border-teal-500"
                      />
                      <button
                        onClick={addCustomEvidence}
                        className="bg-slate-800 text-slate-200 text-xs px-4 rounded-xl border border-slate-700 hover:bg-slate-700"
                      >
                        + 추가
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 6: 이해관계자 ══ */}
            {state.currentStep === 6 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-pink-400 font-black bg-pink-500/10 border border-pink-500/10 px-2.5 py-0.5 rounded-lg">STEP 06</span>
                  <h2 className="text-xl font-bold tracking-tight">이해관계자 협력 확보 (Stakeholder Alignment)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    실행 집행 시 현장에 일어날 업무 과중, 리스크 등 인간적 저항 원인을 분석하고 사전 우려를 해소하여 Win-Win 합의 동력을 창출합니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <label className="text-xs font-black text-slate-400 block">설득이 필요한 추가 이해담당 부서/대상 (선택)</label>
                  <input
                    type="text"
                    value={state.s2extra}
                    onChange={(e) => setState({ ...state, s2extra: e.target.value })}
                    placeholder="예: 법무기획실, 외주 제작 벤더사"
                    className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                  />
                </div>

                <button
                  onClick={() => runAIAnalysis(6)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-pink-500 to-rose-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "부서별 고충과 타협안을 발상하는 중..." : "AI 이해관계자 갈등 분석"}
                </button>

                {state.stakeholders?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-6 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800">
                      👥 주체별 저항 원인 & 설득 논리 시트 (세부 편집 가능)
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {state.stakeholders.map((stk, idx) => (
                        <div key={idx} className="bg-[#0D1B2E]/80 border border-slate-800 rounded-xl p-4.5 space-y-3.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xl bg-slate-800 p-1 rounded">{stk.icon}</span>
                            <input
                              type="text"
                              value={stk.dept}
                              onChange={(e) => {
                                const copy = [...state.stakeholders];
                                copy[idx].dept = e.target.value;
                                setState({ ...state, stakeholders: copy });
                              }}
                              className="font-bold text-xs text-slate-200 bg-transparent border-b border-slate-800 w-full outline-none focus:border-pink-500"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] text-slate-500 block">예상 고충/우려 (Pain Point)</label>
                            <textarea
                              value={stk.concern}
                              onChange={(e) => {
                                const copy = [...state.stakeholders];
                                copy[idx].concern = e.target.value;
                                setState({ ...state, stakeholders: copy });
                              }}
                              className="w-full bg-[#1E293B] text-slate-300 px-3 py-2 border border-slate-800 rounded-lg text-[10px] min-h-[50px] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[9px] text-slate-500 block">구체적 윈-윈 유도책 (WIIFM)</label>
                            <textarea
                              value={stk.logic}
                              onChange={(e) => {
                                const copy = [...state.stakeholders];
                                copy[idx].logic = e.target.value;
                                setState({ ...state, stakeholders: copy });
                              }}
                              className="w-full bg-[#1E293B]/70 text-slate-200 px-3 py-2 border border-slate-800 rounded-lg text-[10px] min-h-[60px] outline-none focus:border-pink-500"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 7: 제약 조건 ══ */}
            {state.currentStep === 7 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-sky-400 font-black bg-sky-500/10 border border-sky-500/10 px-2.5 py-0.5 rounded-lg">STEP 07</span>
                  <h2 className="text-xl font-bold tracking-tight">제약조건 우회 방안 (Constraints Verification)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    투자 비용, 기간 한도, 내부 규정, 그리고 실무자 숙련도 등의 4차원적 한계 장벽을 도출하여 사전에 제어할 수 있는 보정 장치를 구축합니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <label className="text-xs font-black text-slate-400 block">특별히 우려되는 내부 한계 리스크 (선택)</label>
                  <input
                    type="text"
                    value={state.s2extra}
                    onChange={(e) => setState({ ...state, s2extra: e.target.value })}
                    placeholder="예: 실무 가동 예산이 300만 원 한도 내외로 극도로 부족"
                    className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                  />
                </div>

                <button
                  onClick={() => runAIAnalysis(7)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-sky-500 to-blue-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "현실적 우회 로직을 구성하는 중..." : "AI 사차원적 한계 제어망 분석"}
                </button>

                {state.constraints?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-5 animate-slideUp">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800">
                      🏢 4대 현실 장벽 및 대안 가이드
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {state.constraints.map((ct, idx) => (
                        <div key={idx} className="bg-[#0D1B2E] border border-slate-800 rounded-xl p-4 space-y-2">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{ct.icon}</span>
                            <span className="text-xs font-black text-slate-300">{ct.type}</span>
                          </div>
                          <textarea
                            value={ct.body}
                            onChange={(e) => {
                              const copy = [...state.constraints];
                              copy[idx].body = e.target.value;
                              setState({ ...state, constraints: copy });
                            }}
                            className="w-full bg-transparent text-[11px] text-slate-400 leading-relaxed outline-none focus:border-sky-500 min-h-[60px]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 8: 실행 계획 WBS ══ */}
            {state.currentStep === 8 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-teal-400 font-black bg-teal-500/10 border border-teal-500/10 px-2.5 py-0.5 rounded-lg">STEP 08</span>
                  <h2 className="text-xl font-bold tracking-tight">WBS 실행 일정 & R&R 수립 (Action Plan)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    선정한 핵심 전략을 단계적으로 완비하기 위한 단기, 중기, 장기 WBS 수단을 조직화합니다. 업무 책임자(Owner)와 일정, 검증할 핵심 지표(KPI)를 지정합니다.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <label className="text-xs font-black text-slate-400 block">실행 기간 및 한도 제약 조건 지정 (선택)</label>
                  <input
                    type="text"
                    value={state.s2extra}
                    onChange={(e) => setState({ ...state, s2extra: e.target.value })}
                    placeholder="예: 차선 분기(3개월) 내 완료 희망"
                    className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                  />
                </div>

                <button
                  onClick={() => runAIAnalysis(8)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-teal-500 to-indigo-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300" />
                  {aiLoading ? "시각 과제를 설계하는 중..." : "AI 수립 단중장기 실행 로드맵 WBS"}
                </button>

                {state.actions?.length > 0 && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5.5 space-y-6 animate-slideUp overflow-x-auto">
                    <div className="text-xs font-bold text-slate-400 uppercase tracking-widest pb-3 border-b border-slate-800 min-w-[650px]">
                      📋 과제 마일스톤 상세 조정망 (세부 수정 가능)
                    </div>

                    <table className="w-full text-xs text-left text-slate-300 border-collapse min-w-[650px]">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500">
                          <th className="py-2.5 px-2">단계</th>
                          <th className="py-2.5 px-2">세부 명세 과제</th>
                          <th className="py-2.5 px-2 w-32">책임자 (Owner)</th>
                          <th className="py-2.5 px-2 w-24">기한</th>
                          <th className="py-2.5 px-2">성공지표 (KPI)</th>
                          <th className="py-2.5 px-2 w-10">삭제</th>
                        </tr>
                      </thead>
                      <tbody>
                        {state.actions.map((act, idx) => (
                          <tr key={idx} className="border-b border-slate-800/65">
                            <td className="py-3 px-2">
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                act.ph === "short" ? "bg-red-500/10 text-red-400" : act.ph === "mid" ? "bg-blue-500/10 text-blue-400" : "bg-purple-500/10 text-purple-400"
                              }`}>{act.pl}</span>
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="text"
                                value={act.task}
                                onChange={(e) => {
                                  const copy = [...state.actions];
                                  copy[idx].task = e.target.value;
                                  setState({ ...state, actions: copy });
                                }}
                                className="bg-transparent border-b border-slate-800 py-1 w-full text-slate-100 text-xs focus:border-teal-500 outline-none"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="text"
                                value={act.owner}
                                onChange={(e) => {
                                  const copy = [...state.actions];
                                  copy[idx].owner = e.target.value;
                                  setState({ ...state, actions: copy });
                                }}
                                className="bg-[#0D1B2E] border border-slate-800/80 rounded px-2 py-1 text-[11px] w-full"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="text"
                                value={act.due}
                                onChange={(e) => {
                                  const copy = [...state.actions];
                                  copy[idx].due = e.target.value;
                                  setState({ ...state, actions: copy });
                                }}
                                className="bg-[#0D1B2E] border border-slate-800/80 rounded px-2 py-1 text-[11px] w-full"
                              />
                            </td>
                            <td className="py-3 px-2">
                              <input
                                type="text"
                                value={act.kpi}
                                onChange={(e) => {
                                  const copy = [...state.actions];
                                  copy[idx].kpi = e.target.value;
                                  setState({ ...state, actions: copy });
                                }}
                                className="bg-transparent border-b border-slate-800 py-1 w-full text-xs text-slate-400 focus:border-teal-500 outline-none"
                              />
                            </td>
                            <td className="py-3 px-2 text-center">
                              <button
                                onClick={() => {
                                  const filtered = state.actions.filter((_, i) => i !== idx);
                                  setState({ ...state, actions: filtered });
                                }}
                                className="text-slate-500 hover:text-red-400"
                              >
                                ✕
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <button
                      onClick={() => {
                        const copy = [...state.actions];
                        copy.push({
                          ph: "short",
                          pl: "단기",
                          task: "추가 과제를 작성하세요",
                          owner: "HR실무팀",
                          due: "2주내",
                          kpi: "산출 분석서 완성"
                        });
                        setState({ ...state, actions: copy });
                      }}
                      className="text-xs bg-slate-850 hover:bg-slate-800 border border-slate-800 rounded-xl py-2 px-4 font-bold text-slate-300"
                    >
                      + 실행과제 수동 추가
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 9: 슬로건 컨셉 ══ */}
            {state.currentStep === 9 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-pink-400 font-black bg-pink-500/10 border border-pink-500/10 px-2.5 py-0.5 rounded-lg">STEP 09</span>
                  <h2 className="text-xl font-bold tracking-tight">슬로건 한 줄 및 핵심 컨셉 (Slogan & Headline)</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    전체 기획의 방향성과 가치를 한 줄의 울림 있는 핵심 문장으로 제안합니다. 키워드를 클릭해 종합기획서 헤더 영역에 삽화하십시오.
                  </p>
                </div>

                <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <label className="text-xs font-black text-slate-400 block">지향할 핵심가치 어조 (선택)</label>
                  <input
                    type="text"
                    value={state.s2extra}
                    onChange={(e) => setState({ ...state, s2extra: e.target.value })}
                    placeholder="예: 젊고 기민함, 데이터 혁신"
                    className="w-full bg-[#0D1B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-200 outline-none"
                  />
                </div>

                <button
                  onClick={() => runAIAnalysis(9)}
                  disabled={aiLoading}
                  className="w-full bg-gradient-to-r from-pink-500 to-rose-600 text-slate-100 font-extrabold py-3.5 px-4 rounded-xl text-sm shadow-xl flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-5 h-5 text-yellow-300 animate-spin" />
                  {aiLoading ? "컨셉 문양을 헤드라인으로 다듬는 중..." : "AI 슬로건 핵심 컨셉 배정"}
                </button>

                {state.slogan && (
                  <div className="bg-[#1E293B] border border-slate-800 rounded-2xl p-6 space-y-6 animate-slideUp">
                    <div className="space-y-2">
                      <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">🔑 기획 전용 상징 추천 키워드 (클릭하여 기획서에 반영)</label>
                      <div className="flex flex-wrap gap-2">
                        {state.suggestedKeywords.map((kw, i) => {
                          const isPicked = state.pickedKeywords.includes(kw);
                          return (
                            <span
                              key={i}
                              onClick={() => toggleKeyword(kw)}
                              className={`cursor-pointer text-[10px] py-1.5 px-3 rounded-full border transition ${
                                isPicked 
                                  ? "bg-pink-600/20 border-pink-500 text-pink-400 font-bold" 
                                  : "bg-[#0D1B2E] border-slate-800 text-slate-400 hover:border-slate-700"
                              }`}
                            >
                              {kw}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-800/60">
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 font-bold block">기획 슬로건 (한 줄 한 획)</label>
                        <textarea
                          value={state.slogan}
                          onChange={(e) => setState({ ...state, slogan: e.target.value })}
                          className="w-full bg-[#0D1B2E] border border-slate-850 p-3 rounded-xl text-xs text-slate-100 font-bold leading-relaxed focus:border-pink-500 outline-none min-h-[50px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] text-slate-500 font-bold block">브랜드 캐치프레이즈</label>
                        <textarea
                          value={state.catchPhrase}
                          onChange={(e) => setState({ ...state, catchPhrase: e.target.value })}
                          className="w-full bg-[#0D1B2E]/70 border border-slate-850 p-3 rounded-xl text-xs text-slate-300 outline-none focus:border-pink-500 min-h-[50px]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ══ STEP 10: 1-Page 기획 제안서 ══ */}
            {state.currentStep === 10 && (
              <div className="space-y-6 animate-fadeIn">
                <div className="space-y-2">
                  <span className="inline-flex text-[10px] uppercase tracking-wider text-emerald-400 font-black bg-emerald-500/10 border border-emerald-500/10 px-2.5 py-0.5 rounded-lg">STEP 10 · FINAL</span>
                  <h2 className="text-xl font-bold tracking-tight">종합 기획서 제안장</h2>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    수립된 9단계 지표를 융합하여 기획 주체, 수립 목적, 상황분석 및 WBS까지 우아하게 통합한 최고 책임자 보고용 종합제안장입니다.
                  </p>
                </div>

                {/* Main 1-Page proposal card style */}
                <div id="printArea" className="bg-[#1E293B] border border-slate-800/80 rounded-3xl p-8 space-y-8 shadow-2xl">
                  {/* Top Metadata */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-5 border-b border-slate-800/80">
                    <div>
                      <span className="bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent text-[11px] font-black tracking-widest uppercase block mb-1">
                        Executive Summary · {state.pickedKeywords.join(" · ") || "전략 수치 기획"}
                      </span>
                      <h1 className="text-2xl font-black text-slate-100 leading-tight">{state.slogan || "미입력 기획안"}</h1>
                      <p className="text-xs text-slate-400 font-medium italic mt-1.5">"{state.catchPhrase || "미수립된 캐치 명세"}"</p>
                    </div>
                    <div className="text-[10px] text-slate-500 space-y-1 bg-[#0D1B2E] p-3 rounded-xl border border-slate-850 text-left shrink-0 md:text-right">
                      <div><strong>작성기일:</strong> {new Date().toLocaleDateString("ko-KR")}</div>
                      <div><strong>주관 부서:</strong> {state.s1persona || "기획과정 담당"}</div>
                      <div><strong>공조 부직:</strong> {state.s1collab || "사내 협업본부"}</div>
                    </div>
                  </div>

                  {/* Body grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Left details */}
                    <div className="space-y-4">
                      <div className="space-y-1 bg-slate-900/40 p-4 rounded-xl border border-slate-800/50">
                        <h4 className="text-[11px] font-black tracking-wider text-blue-400 uppercase flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5" /> 1. 목적 (Problem Gap Statement)
                        </h4>
                        <p className="text-xs text-slate-300 leading-relaxed pt-1.5">{state.s1gap || "목적 gap 작성 보강필요"}</p>
                        <div className="grid grid-cols-2 gap-2 pt-2 grid-rows-1">
                          <div className="bg-slate-900/70 p-2 rounded text-[10px]">
                            <span className="text-slate-500 block">As-Is</span>
                            <span className="font-bold text-red-400">{state.s1asis || "수치없음"}</span>
                          </div>
                          <div className="bg-slate-900/70 p-2 rounded text-[10px]">
                            <span className="text-slate-500 block">To-Be</span>
                            <span className="font-bold text-green-400">{state.s1tobe || "수치없음"}</span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2 bg-slate-900/40 p-4 rounded-xl border border-slate-800/50">
                        <h4 className="text-[11px] font-black tracking-wider text-purple-400 uppercase flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" /> 2. 상황 (Root Cause Analysis)
                        </h4>
                        <div className="space-y-1">
                          <div className="text-[10px] text-slate-500">도출된 최악 원인 (MECE Leaf)</div>
                          <p className="text-xs text-slate-300 leading-relaxed font-semibold">"{state.selectedKeyCause || "분석 전"}"</p>
                        </div>
                        {state.whyChain?.[4] && (
                          <div className="space-y-1.5 border-t border-slate-800 pt-2 mt-2">
                            <span className="text-[9px] text-purple-400 font-bold block">5Why 연쇄 원인 추적 결과</span>
                            <p className="text-xs text-slate-300 leading-relaxed">"{state.whyChain[4]}"</p>
                          </div>
                        )}
                      </div>

                      {state.stakeholders?.length > 0 && (
                        <div className="space-y-2 bg-slate-900/40 p-4 rounded-xl border border-slate-800/50">
                          <h4 className="text-[11px] font-black tracking-wider text-pink-400 uppercase flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5" /> 3. 이해담당자 Align 조율 전략
                          </h4>
                          <div className="space-y-2">
                            {state.stakeholders.map((s, idx) => (
                              <div key={idx} className="text-[10px] border-b border-slate-800/40 pb-1.5 last:border-0 last:pb-0">
                                <div className="font-bold text-slate-300 flex items-center gap-1">
                                  <span>{s.icon}</span> <span>{s.dept}</span>
                                </div>
                                <p className="text-slate-400 italic pt-0.5">우려: {s.concern}</p>
                                <p className="text-slate-300 pt-0.5">설득전략: {s.logic}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right details */}
                    <div className="space-y-4">
                      <div className="space-y-2 bg-emerald-950/10 p-4 rounded-xl border border-emerald-500/20">
                        <h4 className="text-[11px] font-black tracking-wider text-emerald-400 uppercase flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" /> 4. 전략 해결전략 (Core strategy)
                        </h4>
                        <p className="text-xs font-bold text-slate-100 leading-relaxed">"{state.s4sol1 || "전략입력 보충필요"}"</p>
                        {state.s4sol2 && <p className="text-[10px] text-slate-400">보조 대안: {state.s4sol2}</p>}
                        {state.s4sol3 && <p className="text-[10px] text-slate-400">전후 백업: {state.s4sol3}</p>}
                      </div>

                      {state.actions?.length > 0 && (
                        <div className="space-y-2 bg-slate-900/40 p-4 rounded-xl border border-slate-800/50">
                          <h4 className="text-[11px] font-black tracking-wider text-teal-400 uppercase flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5" /> 5. 실행 로드맵 WBS 명세
                          </h4>
                          <div className="space-y-2 text-[10px]">
                            {state.actions.map((act, i) => (
                              <div key={i} className="flex justify-between items-start border-b border-slate-800/40 pb-1.5 last:border-0 last:pb-0">
                                <div className="space-y-0.5">
                                  <span className="font-bold text-slate-200">[{act.pl}] {act.task}</span>
                                  <div className="text-slate-500">성과지표: {act.kpi}</div>
                                </div>
                                <span className="text-slate-400 shrink-0 select-none">({act.owner} / {act.due})</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-2 bg-slate-900/40 p-4 rounded-xl border border-slate-800/50">
                        <h4 className="text-[11px] font-black tracking-wider text-amber-500 uppercase flex items-center gap-1.5">
                          <ShieldAlert className="w-3.5 h-3.5" /> 6. 우회 제약조건 제어망
                        </h4>
                        <div className="grid grid-cols-2 gap-2 text-[10px]">
                          {state.constraints.map((ct, idx) => (
                            <div key={idx} className="bg-slate-900/70 p-2.5 rounded border border-slate-850/60 leading-relaxed">
                              <span className="font-bold text-slate-400 block mb-0.5">{ct.type}</span>
                              <span className="text-slate-500 leading-relaxed block">{ct.body}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Print footer text elements */}
                  <div className="pt-5 border-t border-slate-800/80 flex flex-col md:flex-row justify-between items-center gap-4 text-[10px] text-slate-500 font-bold">
                    <span>이 검토안은 GAM Consulting Problem-Solving Master 교육용 정식 산출물입니다.</span>
                    <span>© 2026 GAM Consulting. All Rights Reserved.</span>
                  </div>
                </div>

                {/* Print action selectors */}
                <div className="flex flex-wrap gap-2.5">
                  <button
                    onClick={() => {
                      const txt = `
■ 종합 기획서 제안장
작성일: ${new Date().toLocaleDateString("ko-KR")}
컨셉: ${state.slogan}

【목적】
${state.s1gap}
현재: ${state.s1asis} / 목표: ${state.s1tobe}

【근본원인】
${state.whyChain[4]}

【해결책】
1순위: ${state.s4sol1}
2순위: ${state.s4sol2}

© 2026 GAM Consulting
                      `;
                      navigator.clipboard.writeText(txt.trim());
                      alert("종합 텍스트 기획서가 클립보드에 무사히 복사되었습니다.");
                    }}
                    className="bg-[#12B886]/10 hover:bg-[#12B886]/20 border border-[#12B886]/30 text-[#12B886] font-bold text-xs py-2.5 px-4 rounded-xl flex items-center gap-2"
                  >
                    <Copy className="w-4 h-4" /> 텍스트 기획 복사
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs py-2.5 px-4 rounded-xl flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" /> PDF 출력 / 저장 (A4 대응)
                  </button>
                  <button
                    onClick={handleResetWBSState}
                    className="bg-[#ef4444]/10 hover:bg-[#ef4444]/20 border border-[#ef4444]/30 text-[#ef4444] text-xs py-2.5 px-4 rounded-xl font-bold"
                  >
                    🔄 완전 새 문제로 시작
                  </button>
                </div>
              </div>
            )}

            {/* Workplace wizard footer controls */}
            <div className="flex justify-between items-center pt-8 border-t border-slate-800/80">
              {state.currentStep > 1 ? (
                <button
                  onClick={handlePrevStep}
                  className="bg-[#1E293B] hover:bg-slate-800 border border-slate-850 text-slate-300 font-bold py-2.5 px-4.5 rounded-xl text-xs flex items-center gap-2 transition"
                >
                  <ChevronLeft className="w-4 h-4" /> 이전 단계
                </button>
              ) : (
                <div />
              )}
              {state.currentStep < 10 ? (
                <button
                  onClick={handleNextStep}
                  className="bg-gradient-to-r from-blue-500 to-purple-600 text-white font-bold py-2.5 px-5 rounded-xl text-xs flex items-center gap-2 tracking-tight transition active:scale-95"
                >
                  다음 단계 수립 <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <div />
              )}
            </div>

          </main>
        </div>
      )}
    </div>
  );
}
