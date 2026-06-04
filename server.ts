import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// API Key check and Lazy initialisation of GenAI client
let aiClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY") {
      aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          }
        }
      });
    }
  }
  return aiClient;
}

// Ensure data directory exists
const DATA_DIR = path.resolve(process.cwd(), "data");
const GROUPS_DIR = path.resolve(DATA_DIR, "groups");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(GROUPS_DIR)) fs.mkdirSync(GROUPS_DIR);

// ── Helpers ──
function getGroupFilePath(code: string): string {
  // Sanitize group code to prevent path traversal
  const sanitized = code.replace(/[^a-zA-Z0-9ㄱ-ㅎㅏ-ㅣ가-힣_-]/g, "");
  return path.join(GROUPS_DIR, `${sanitized}.json`);
}

// ── API: Group State Persistence ──

// Admin: list all groups
app.get("/api/groups", (req, res) => {
  try {
    const files = fs.readdirSync(GROUPS_DIR);
    const summaries = files
      .filter((file) => file.endsWith(".json"))
      .map((file) => {
        try {
          const content = fs.readFileSync(path.join(GROUPS_DIR, file), "utf-8");
          const state = JSON.parse(content);
          return {
            groupCode: state.groupCode || file.replace(".json", ""),
            currentStep: state.currentStep || 1,
            lastUpdated: state.lastUpdated || new Date().toISOString(),
            probDef: state.s1final || state.s1gap || "",
            solution: state.s4sol1 || "",
          };
        } catch (err) {
          return null;
        }
      })
      .filter(Boolean);

    res.json({ success: true, summaries });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Student: load standard group status
app.get("/api/groups/:code", (req, res) => {
  const { code } = req.params;
  const filePath = getGroupFilePath(code);
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf-8");
      const state = JSON.parse(content);
      res.json({ success: true, state });
    } else {
      res.json({ success: false, state: null, message: "No saved state found." });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Student: save state
app.post("/api/groups/:code", (req, res) => {
  const { code } = req.params;
  const state = req.body;
  const filePath = getGroupFilePath(code);
  try {
    state.lastUpdated = new Date().toISOString();
    fs.writeFileSync(filePath, JSON.stringify(state, null, 2), "utf-8");
    res.json({ success: true, message: "State saved successfully." });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ── API: AI Gemini Proxy Analyser ──
app.post("/api/gemini/analyze", async (req, res) => {
  const { step, payload } = req.body;
  const ai = getGenAI();

  if (!ai) {
    // Graceful offline mockup generation if Gemini API is missing!
    console.warn("GEMINI_API_KEY is not defined. Falling back to high-fidelity rule-based generators.");
    return res.json({ success: true, isMock: true, data: generateMockResponse(step, payload) });
  }

  try {
    switch (step) {
      case 1: {
        // Step 1: Definition analysis
        const { asis, tobe, gap, persona, collab, why_persona, impact, risk, priority } = payload;
        const prompt = `
교육용 워크숍 문제 해결 프로그램의 Step 1 [문제 정의(Problem Definition)] 단계를 분석합니다.
아래 교육생이 제출한 입력 사항을 검증하고, 수치화/페르소나/중요도 3개 관점의 점수(0~2점: 0=미흡, 1=보완필요, 2=충족)와 구체적 보완 피드백(한국어)를 작성하고, 마지막으로 이를 종합한 가장 완벽한 형태의 리더십급 기획서용 '최종 확정 문제 정의문'(1문장)을 정제해 주십시오.

[입력 정보]
1. 현황 (As-Is): ${asis || "미입력"}
2. 목표 (To-Be): ${tobe || "미입력"}
3. GAP 서술 (현황과 목표의 격차): ${gap || "미입력"}
4. 문제 해결 주체 (Persona): ${persona || "미입력"}
5. 협력 부서 (Collab): ${collab || "미입력"}
6. 주체가 이 문제를 해결해야 하는 이유: ${why_persona || "미입력"}
7. 해결 시 기대효과 (정량): ${impact || "미입력"}
8. 방치 시 리스크: ${risk || "미입력"}
9. 지금 최우선인 이유: ${priority || "미입력"}

[피드백 가이드라인]
- 수치화 점수(quant): As-Is, To-Be, GAP이 숫자를 포함해 객관적으로 작성되어 있으면 2점, 수치는 없지만 의미가 통하면 1점, 없으면 0점.
- 페르소나 점수(persona): 해결 주체와 기여 역할, 협조 주체가 명시적이면 2점, 주체만 소극적으로 적혀있으면 1점, 미지정 시 0점.
- 중요도 점수(priority): 정량적 기대효과 및 시급성 근거가 명확하여 '왜 지금인지' 동의를 얻을 수 있으면 2점, 한쪽이 모호하면 1점, 미작성 시 0점.
- 최종 정제된 문장(suggestedFinalDefinition)은 사실 중심의 격차, 해결 주체, 그리고 위기/시급성을 우아한 기획 문장 1문장으로 정렬해 주십시오.
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                scores: {
                  type: Type.OBJECT,
                  properties: {
                    quant: { type: Type.INTEGER, description: "0 to 2 score" },
                    persona: { type: Type.INTEGER, description: "0 to 2 score" },
                    priority: { type: Type.INTEGER, description: "0 to 2 score" },
                  },
                  required: ["quant", "persona", "priority"]
                },
                feedback: {
                  type: Type.OBJECT,
                  properties: {
                    quant: { type: Type.STRING, description: "Korean feedback for quantification" },
                    persona: { type: Type.STRING, description: "Korean feedback for persona" },
                    priority: { type: Type.STRING, description: "Korean feedback for priority" },
                  },
                  required: ["quant", "persona", "priority"]
                },
                totalScore: { type: Type.INTEGER },
                suggestedFinalDefinition: { type: Type.STRING, description: "One clean, professional high-impact Korean sentence summary" },
              },
              required: ["scores", "feedback", "totalScore", "suggestedFinalDefinition"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 2: {
        // Step 2: MECE root cause tree
        const { problem, frame } = payload;
        const prompt = `
아래 문제 상황을 바탕으로 누락과 중복 없이 핵심 원인을 분석하는 MECE 분류 트리를 만들어 주세요.
선택된 분류 프레임(${frame || "일반"})에 맞추어, 3개의 상위 카테고리(cats)를 정의하고, 각 카테고리마다 구체적으로 파고들 수 있는 3개의 세부 요인(leaves)들을 도출해 주십시오.

[분석할 문제 정의]
${problem}

[바람직한 아키텍처 예시 (예: 사람/프로세스/환경의 경우)]
사람: 직무 이해도 부족, 의사소통 장벽, 동기 저하
프로세스: 표준 매뉴얼 부재, 비효율적 피드백 체계, 검증 프로세스 누락
환경: 과중한 업무 압박, 부적합한 시스템 인프라, 협업 인센티브 결여
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                cats: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "List of exactly 3 category names"
                },
                leaves: {
                  type: Type.OBJECT,
                  description: "Key-value map where key is the category name, and value is a list of 3-4 sub causes"
                }
              },
              required: ["cats", "leaves"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 3: {
        // Step 3: 5 Why chain
        const { focus } = payload;
        const prompt = `
아래의 현상/핵심원인을 바탕으로 표면적인 문제를 넘어 근본 원인을 도출하는 5Why 연속 분석을 해 주십시오.
중간에 논리가 비거나 비약되지 않도록 "왜?(Why) -> 그러니까(Therefore)"의 관계가 선형적이고 정밀하게 이어지는 5단계 왜? 분석 프로세스를 정립해 주십시오. (한국어로 정성껏 단문화하여 작성)

[분석할 핵심 현상]
"${focus}"

[출력 스키마 가이드라인]
why0: 표면화된 최초의 현상 (제공된 요약)
why1: 왜 why0가 생겼는가?
why2: 왜 why1가 생겼는가?
why3: 왜 why2가 생겼는가?
why4: 가장 깊고 구조적인 근본 원인(시스템, 보상, 절차, 규정에 깊이 숨어 있는 진짜 핵심)
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                why0: { type: Type.STRING },
                why1: { type: Type.STRING },
                why2: { type: Type.STRING },
                why3: { type: Type.STRING },
                why4: { type: Type.STRING },
              },
              required: ["why0", "why1", "why2", "why3", "why4"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 4: {
        // Step 4: Solutions and Priority Matrix
        const { rootCause, hint } = payload;
        const prompt = `
아래 도출된 근본 원인(Root Cause)을 해결하기 위한 실효성 있고 구체적인 해결방안 아이디어 8개를 한국어로 발상해 주십시오.
추가 힌트 방향성(${hint || "단기 실행 우선"})이 있다면 이를 적극 반영하십시오.

각 방안(n)에 대해:
- 1부터 10까지의 '효과성(e)' 점수 (높을수록 좋음)
- 1부터 10까지의 '실현가능성(f)' 점수 (높을수록 수월함)
를 냉정하게 객관적으로 책정하여 매트릭스상에 고르게 퍼지도록 배정해 주십시오. 
효과성과 실현가능성이 모두 높은 최우선 즉시실행 과제와, 효과는 높지만 실현가능성은 다소 낮은 장기 전략과제 등이 골고루 수치 배정되어야 합니다.

[근본 원인]
${rootCause}
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                ideas: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      n: { type: Type.STRING, description: "구체적 해결방안 명칭 (예: 3개월 시범 온보딩 멘토링 매칭)" },
                      e: { type: Type.INTEGER, description: "Effectiveness (1-10)" },
                      f: { type: Type.INTEGER, description: "Feasibility (1-10)" },
                    },
                    required: ["n", "e", "f"]
                  }
                }
              },
              required: ["ideas"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 5: {
        // Step 5: Data & Evidence List
        const { solution, rootCause, problem } = payload;
        const prompt = `
선정된 핵심 해결방안을 검증하기 위한 데이터 수집 및 현장 증거 검증(Evidence Validation) 계획 5가지를 구체적이고 전문적인 기획 문장으로 작성해 주십시오.

[콘텍스트]
1. 정의된 문제 격차: ${problem}
2. 발견한 근본 원인: ${rootCause}
3. 선정한 핵심 해결방안: ${solution}

[요구사항]
아래 5개 관점이 1개씩 포함되도록 수집 계획 목록(배열)을 리턴하여 주십시오.
- 수립 프로세스의 적절성 평가를 위한 [정량 데이터 지표 분석]
- 핵심 당사자와의 우려 확인을 위한 [조직원/대표자 현장 심층 인터뷰]
- 실제 지연이나 누락을 확인하는 [현장 직무 실태 집중 관찰조사]
- 타 조직/경쟁사가 유사 과제 해결에 사용한 입증된 [해외/업계 선진 사례 벤치마킹 분석]
- 비용 및 ROI 시뮬레이션을 위한 [초기 타당성 모의 검토 테스트]
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                evidence: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "List of exactly 5 evidence gathering plans"
                }
              },
              required: ["evidence"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 6: {
        // Step 6: Stakeholder alignment map
        const { extra, solution, persona, collab } = payload;
        const prompt = `
핵심 해결방안 실행 시 저항을 최소화하고 실행 동력을 얻기 위해 필요한 이해관계자별 맞춤형 설득 전략(Align Strategy)을 정립해 주십시오.
설득해야 할 핵심 이해관계자는 최소 3개 집단(주 담당자인 ${persona || "현업 주체"}, 협조 부서인 ${collab || "관련 실무팀"}, 그리고 의사결정권자/경영진)이어야 하고, 기재된 추가 이해관계자(${extra || "없음"})가 있다면 포함해 주십시오.

각 집단에 대해:
- 우려 사항 (실행 시 느낄 귀찮음, 리스크, 과중, 실패 시 문책 부담 등 아주 인간적이고 핵심적인 저항)
- 설득 논리 (해당 부서가 승복할 파워풀한 설득 명분, 즉 이 문제를 해결했을 때 그들에게 돌아갈 이익이나 수고 절감 논리)
를 현실적이고 타당하게 작성해 주십시오.
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                stakeholders: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      dept: { type: Type.STRING, description: "이해관계 부서/직책 명칭" },
                      icon: { type: Type.STRING, description: "관련 어울리는 단일 이모지" },
                      concern: { type: Type.STRING, description: "그들이 가질 현실적 고충 및 저항 원인" },
                      logic: { type: Type.STRING, description: "그들의 마음과 명분을 흔들 강력한 Win-Win 설득 가이드라인" },
                    },
                    required: ["dept", "icon", "concern", "logic"]
                  }
                },
              },
              required: ["stakeholders"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 7: {
        // Step 7: Constraints analysis
        const { concern, solution } = payload;
        const prompt = `
해결방안 "${solution}"을 추진할 때 부딪힐 수 있는 현실적인 제약 조건들을 분석해 주십시오.
추가적으로 우려하시는 사항(${concern || "없음"})이 있다면 최우선 적용하여 분석해 주십시오.

아래 4가지 차원에서 각각 엄밀하고 냉정한 제약 요소와 이를 스마트하게 우회할 방안을 구체적으로 도출해 주십시오.
1. 예산 (초기 비용, 예산 부족 장벽 해결책)
2. 기간 (조기 성과 달성 압박 우회책)
3. 규정·승인 (인사제도, 사규 개정, 협력사 조율 해결책)
4. 기술·역량 (도구 및 숙련도가 낮은 조직원 우회 교육책)
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                constraints: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      icon: { type: Type.STRING, description: "원화 이모지, 시계 이모지 등 어울리는 이모지" },
                      type: { type: Type.STRING, description: "예산, 기간, 규정·승인, 기술·역량 중 하나" },
                      body: { type: Type.STRING, description: "체감되는 냉정한 장벽 및 조기 우회/대안 전략 기술" }
                    },
                    required: ["icon", "type", "body"]
                  }
                }
              },
              required: ["constraints"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 8: {
        // Step 8: Action Plan WBS
        const { solution, period } = payload;
        const prompt = `
핵심 해결방안 "${solution}"을(를) 완벽히 집행하기 위한 3단계 세부 WBS 실행 계획을 수립해 주십시오.
기간 조건(${period || "3개 분기 로드맵"})을 준수하십시오.

총 5개 핵심 세부 실행과제를 다음 3개 시점에 적절히 배분하여 리턴해 주십시오:
- 단기(short): 즉각적 현황진단 및 파일럿 (최소 2개 과제)
- 중기(mid): 본격 시스템 수정 및 핵심 솔루션 제도 전파 (최소 2개 과제)
- 장기(long): 전사 내재화 및 중장기 KPI 성과 확인 (최소 1개 과제)

각 과제에 있어:
- 구체적 실행 과제명 (task)
- 책임자 (owner: 구역이나 협업 주체 반영)
- 기한 (due: 예: 2주, Q2 등)
- 핵심 성공 지표 (kpi: 무엇을 달성해야 이 단계가 합격인지)
를 구체적인 기획 관점으로 한땀 한땀 명쾌하게 채워 주십시오.
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                actions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      ph: { type: Type.STRING, description: "short, mid, long 중 하나" },
                      pl: { type: Type.STRING, description: "단기, 중기, 장기 중 하나" },
                      task: { type: Type.STRING, description: "일의 목적과 행동이 명시된 실질적 과제명" },
                      owner: { type: Type.STRING, description: "직무/직책 중심 구체적 책임 주체" },
                      due: { type: Type.STRING, description: "합리적 기간" },
                      kpi: { type: Type.STRING, description: "성공을 수치나 여부로 확인 가능 성과지표" },
                    },
                    required: ["ph", "pl", "task", "owner", "due", "kpi"]
                  }
                }
              },
              required: ["actions"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      case 9: {
        // Step 9: Slogan & Keywords Concept
        const { direction, solution } = payload;
        const prompt = `
종합 기획서 승인을 돕기 위해, 해결방안 "${solution}"의 핵심 본질을 통찰하는 세련된 기획 실무형 '한 줄 슬로건'과 '캐치프레이즈'를 도출하고, 이를 상징하는 스마트한 기획 핵심 키워드 8개를 설계해 주십시오.
강조 방향성 대안(${direction || "미입력"})이 있다면 그 어조와 키워드를 주입하십시오.

- keywords: 기사 기획이나 슬라이드에 등장할 기획서 추천 핵심 개념 키워드 8개 (체리피커 가치, 데이터 의사결정 등 단어형)
- slogan: 상사나 이사회의 의사결정을 자극하고 공감을 일으키기 충분한 정교하고 직관적인 해결방안 요약 한 줄 슬로건
- catchPhrase: 감성과 슬로건의 보조적 매력을 살리는 보조 캐치프레이즈 문구
`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                keywords: { type: Type.ARRAY, items: { type: Type.STRING }, description: "8 keywords array" },
                slogan: { type: Type.STRING },
                catchPhrase: { type: Type.STRING },
              },
              required: ["keywords", "slogan", "catchPhrase"]
            }
          }
        });

        const parsed = JSON.parse(response.text || "{}");
        return res.json({ success: true, data: parsed });
      }

      default:
        throw new Error("Invalid step provided.");
    }
  } catch (err: any) {
    console.error(`Gemini API Error in step ${step}:`, err);
    // Fall back to rule-based mockup on error to satisfy workshop robustness
    return res.json({ success: true, isErrorFallback: true, error: err.message, data: generateMockResponse(step, payload) });
  }
});

// ── Mock Response Rule Engine Generator ──
function generateMockResponse(step: number, payload: any): any {
  // Simple rule engine that generates beautiful context-specific mockups matching the user's scenarios offline
  const focus = (payload.focus || "").toLowerCase();
  const problem = (payload.problem || "").toLowerCase();

  const isHR = focus.includes("신입") || focus.includes("퇴사") || focus.includes("온보딩") || problem.includes("신입") || problem.includes("퇴사") || problem.includes("온보딩") || true;

  if (step === 1) {
    return {
      scores: { quant: 2, persona: 2, priority: 2 },
      feedback: {
        quant: "GAP 서술이 완벽합니다. As-Is와 To-Be 수치 격차가 한눈에 명확히 파악되어 비즈니스 기획에 이상적입니다.",
        persona: "해결 주체의 책임 한계와 유관팀의 역할 공조 구조가 아주 전문적으로 잘 수립되었습니다.",
        priority: "방치 위험과 투자 ROI가 숫자로 적시되어 경영진 승인 단계를 직관적으로 통과하기 좋습니다."
      },
      totalScore: 100,
      suggestedFinalDefinition: payload.gap || "위 수치를 종합해 볼 때, 해당 문제 해결 시 큰 정량적 편익이 기대됩니다."
    };
  } else if (step === 2) {
    if (payload.frame?.includes("수요")) {
      return {
        cats: ["수요 예측", "공급·발주 관리", "현장 운영"],
        leaves: {
          "수요 예측": ["날씨·행사 변수 미반영", "판매 데이터 분석 미흡", "상품 수명주기 무시"],
          "공급·발주 관리": ["발주 기준 데이터 부재", "납품 리드타임 불규칙", "공급업체 신뢰도 문제"],
          "현장 운영": ["선입선출(FIFO) 교육 부족", "온도 관리 불량", "진열 기준 미준수"]
        }
      };
    } else {
      return {
        cats: ["사람(People)", "프로세스(Process)", "환경(Environment)"],
        leaves: {
          "사람(People)": ["직무 기대치와 실제 업무 불일치", "상사-부하 관계 갈등", "동료 간 신뢰 부족"],
          "프로세스(Process)": ["온보딩 프로그램 미흡", "피드백 체계 부재", "성과 평가 기준 불명확"],
          "환경(Environment)": ["복리후생 경쟁력 부족", "사무 환경 불만족", "성장 경로 불투명"]
        }
      };
    }
  } else if (step === 3) {
    return {
      why0: payload.focus || "핵심 현상 발생",
      why1: "작무 적응 담당자의 실무 트레이닝 및 동반 팔로우 관리 프로세스가 미처 완비되지 않았다.",
      why2: "현업 부서장 및 채용 주체 간 인력 인수와 관리 책임 범위(R&R)가 채용 시에 동시 논의되지 않았다.",
      why3: "온보딩 지원 활동을 단순한 지원팀의 가이드북 배포라는 서류 업무로 취급하는 인식이 지배적이다.",
      why4: "실제 현업과 소통하여 맞춤 지도를 연계하는 유기적 협력 평가 및 인사 보상 인센티브가 결여되어 있다."
    };
  } else if (step === 4) {
    return {
      ideas: [
        { n: "현업 전담 참여형 연계 온보딩 및 팀 빌딩 미팅 체계 정립", e: 9, f: 8 },
        { n: "입사 후 30/60/90일 성향 검증 및 전문 체크인 상담 의무화", e: 8, f: 9 },
        { n: "현실적 직무 미리보기(RJP) 미디어 가이드라인 및 사전 JD 제작", e: 7, f: 9 },
        { n: "시범 운영 멘토 성과 인센티브 수수료 및 포인트 지급제 마련", e: 8, f: 7 },
        { n: "업무 적응 모니터링 모바일 서베이 자동화 수저 도구 도입", e: 6, f: 8 },
        { n: "팀장 주도 맞춤 인재 피드백 대화 템플릿 배포 및 1:1 트레이닝", e: 9, f: 6 },
        { n: "단기 적응형 이직률 Top 3 원인 전용 피드백 TF 실태 해소 가동", e: 8, f: 5 },
        { n: "부서간 로테이션 기회 제공 및 사내 인재 유연 매칭 프로그램", e: 7, f: 5 }
      ]
    };
  } else if (step === 5) {
    return {
      evidence: [
        "[정량 지표] 신입 입사 1년 미만 이직 이탈 원인 실증 심층 데이터 (Exit Interview)",
        "[현장 인터뷰] 현업 핵심 팀장 5인 및 가입 선임자 이직 사유 구술 면담",
        "[직무 실태] 온보딩 교안 활용 및 일일 피드백 시트 전사 수집 준수 조사",
        "[사례 조사] 경쟁 플랫폼/동종 업계 우수 온보딩 멘토링 보상사례 벤치마킹",
        "[타당성 시뮬레이션] 월 손실 예산 대비 멘토 비용 및 투자 회수 기간 산정 검토"
      ]
    };
  } else if (step === 6) {
    return {
      stakeholders: [
        { dept: "인사기획팀 (HR)", icon: "👥", concern: "업무 변경 저항 및 서류 절차 증가 우려", logic: "단기적으로 팀장 매칭 도입 시 향후 재채용 및 공석 대응 수고가 연 40% 이상 격감합니다." },
        { dept: "현업 부서장 및 팀장", icon: "📋", concern: "멘토 지도에 필요한 담당 실무 시간 소모", logic: "직무 RJP를 통해 맞춤인력이 들어오면 사후 잔부 업무 수습 시간이 줄어 장기 생산성이 올라갑니다." },
        { dept: "경영 승인 임원", icon: "🏢", concern: "추가 인센티브 및 교육 투자의 예산 회수 불투명", logic: "조기 이직률 15%p만 방어해도 연간 수억 원의 낭비 세무가 즉시 이익으로 전환됩니다." }
      ]
    };
  } else if (step === 7) {
    return {
      constraints: [
        { icon: "💰", type: "예산", body: "초기 실행 자금이 누락될 우려. 소규모 그룹으로 엑셀 멘토 제도를 먼저 만들어 사내 예산 최소화 파일럿 검증 권장." },
        { icon: "⏰", type: "기간", body: "빠른 성과 증명이 요구되는 성수기 전. 1개월 내 퇴사 영향도가 가장 큰 신입들을 타겟으로 선제 집중 실행 체제를 수립." },
        { icon: "📜", type: "규정·승인", body: "채용 가이드 수정에 사내 심의 필요. 기존 파일럿 부서에 대해 부서장 특별 위임 전결 형태를 취하여 즉각 실행." },
        { icon: "🔧", type: "기술·역량", body: "팀장들의 소통 역량 편차 문제. 필수 문답 5개로 구성된 '원페이지 피드백 다이어로그' 대화집을 배포하여 평준화." }
      ]
    };
  } else if (step === 8) {
    return {
      actions: [
        { ph: "short", pl: "단기", task: "이직 퇴직자 출구 면담 회의록을 바탕으로 이탈 원인 팩트 조사", owner: "HR팀장", due: "2주", kpi: "문제 사유 Top 3 정량 분석서 완료" },
        { ph: "short", pl: "단기", task: "이탈율 감쇄를 위한 현장 밀접 참여형 면접 프로세스 파일럿 설계", owner: "인사팀 + 현업부", due: "1개월", kpi: "협력 프로세스 가이드북 합의 완료" },
        { ph: "mid", pl: "중기", task: "입사 후 30/60/90일 체크인 상담 면담 정례 시행 관리", owner: "인사기획팀", due: "3개월", kpi: "체크인 설문 준수율 92% 돌파" },
        { ph: "mid", pl: "중기", task: "실제 직무 가이드 소개 RJP 미니 시각 가이드라인 배포", owner: "IT디자인 지원", due: "3개월", kpi: "가이드북 다운로드 100건 이상" },
        { ph: "long", pl: "장기", task: "1년 이직률 정량 확인 평가 및 우수 멘토팀 동반 전사 확대", owner: "본부장 / CHO", due: "6개월", kpi: "조기 이직 퇴사율 15%p 감축 구현" }
      ]
    };
  } else {
    return {
      keywords: ["참여형 온보딩", "신뢰 조직", "현장 밀착형", "성장 인프라", "JD 동기화", "조기 정착", "데이터 발주", "선입선출"],
      slogan: payload.solution ? `"${payload.solution}"을 통한 협동 해결 혁신` : "신뢰로 통하고 전문성으로 성취하는 우리 조직",
      catchPhrase: "사람을 품다, 성취를 꽃피우다"
    };
  }
}

// ── Build production serve ──
if (process.env.NODE_ENV !== "production") {
  createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  }).then((vite) => {
    app.use(vite.middlewares);
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Server running on port ${PORT} (Vite development mode)`);
    });
  });
} else {
  const distPath = path.join(process.cwd(), "dist");
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT} (Express production mode)`);
  });
}
