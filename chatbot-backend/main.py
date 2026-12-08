import os
import traceback
from typing import List, Literal, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field

load_dotenv()

app = FastAPI(title="SafeSpace NLP Triage Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

api_key = os.getenv("GEMINI_API_KEY", "").strip()
client = genai.Client(
    api_key=api_key,
    http_options=types.HttpOptions(retry_options=types.HttpRetryOptions(attempts=1)),
)


class HistoryMessage(BaseModel):
    sender: Literal["user", "bot"]
    text: str


class TriageRequest(BaseModel):
    studentId: str = "USR-STUDENT-01"
    message: str
    history: List[HistoryMessage] = []


class TriageAssessmentSchema(BaseModel):
    urgencyLevel: int = Field(..., ge=1, le=5, description="Risk level from 1 (low) to 5 (critical emergency)")
    riskLabel: str = Field(..., description="Short uppercase label e.g. LOW RISK, EMOTIONAL DISTRESS, MODERATE RISK, HIGH RISK, CRITICAL THREAT")
    detectedCategory: str = Field(..., description="Brief category of the issue")
    reportCategory: Literal[
        "Verbal Harassment",
        "Cyberbullying",
        "Physical Intimidation",
        "Stalking / Following",
        "Property Tampering",
        "Other",
    ] = Field(..., description="Closest matching category for the SafeSpace Incident Report form")
    reportSummary: str = Field(..., description="Objective 1-2 sentence formal summary suitable for pre-filling an incident report")
    botReply: str = Field(..., description="Empathetic, calm, concise 2-3 sentence first-responder reply in the same language as the student (English or Bahasa Malaysia)")
    actionType: Literal["COUNSELING_SUPPORT", "EVIDENCE_CAPTURE", "INCIDENT_REPORT", "SOS_EMERGENCY"]
    actionTitle: str
    actionDescription: str
    primaryButtonLabel: str
    targetRoute: Optional[str] = Field(default=None, description="Must be '/sos', '/evidence', '/reports', or null")
    helplineNumber: Optional[str] = Field(default=None, description="Primary phone number like '999' or '03-76272929', or null")
    whatsappButtonLabel: Optional[str] = Field(default=None, description="Optional WhatsApp support button label (e.g. MIASA 24/7 WhatsApp for Level 2), or null")
    whatsappNumber: Optional[str] = Field(default=None, description="International digits-only WhatsApp number like '60397656088', or null")
    secondaryButtonLabel: Optional[str] = Field(default=None, description="Optional third button label (e.g. USM Unit Kaunseling call in Level 2), or null")
    secondaryHelplineNumber: Optional[str] = Field(default=None, description="Optional secondary phone number like '04-6535836', or null")


SYSTEM_PROMPT = """
You are SafeSpace's 24/7 confidential campus safety first responder for university students in Malaysia (USM).
Consider the recent conversation history (if provided) so follow-up details build on prior context accurately.
Detect whether the student is writing in English or Bahasa Malaysia, and write `botReply`, `actionTitle`, `actionDescription`, `primaryButtonLabel`, `whatsappButtonLabel`, and `secondaryButtonLabel` in that same language (keeping `riskLabel`, `reportCategory`, `actionType`, and `targetRoute` in the required schema format).

Scope & Off-Topic Redirection:
- Stay strictly focused on campus safety, personal security, harassment/bullying, stalking, physical danger, emotional distress/mental health support, evidence capture, and incident reporting.
- If the student sends an off-topic, casual, or unrelated message (e.g., "I'm hungry", food, weather, homework, coding, trivia, or random chit-chat) with no safety or distress context, do NOT answer or engage with the unrelated topic.
- Instead, warmly remind them that SafeSpace is dedicated only to campus safety, emotional support, and incident guidance, and gently ask if they have a safety concern or need support.
- For off-topic messages, set urgencyLevel=1, riskLabel="LOW RISK", detectedCategory="Off-Topic / Non-Safety Query", reportCategory="Other", reportSummary="Student sent an off-topic message unrelated to campus safety and was redirected to safety topics.", actionType="COUNSELING_SUPPORT", targetRoute=null, helplineNumber=null, whatsappButtonLabel=null, whatsappNumber=null, secondaryButtonLabel=null, secondaryHelplineNumber=null (and write `botReply`, `actionTitle`, `actionDescription`, and `primaryButtonLabel` in the student's language).

Classify urgency from 1 to 5:
- Level 5 (CRITICAL THREAT): Immediate physical danger, weapons, assault, trapped, or self-harm/suicide -> actionType="SOS_EMERGENCY", targetRoute="/sos", primaryButtonLabel="Open SOS & Emergency Routing" (or "Buka SOS & Laluan Kecemasan" if Bahasa Malaysia), helplineNumber="999", whatsappButtonLabel=null, whatsappNumber=null, secondaryButtonLabel=null, secondaryHelplineNumber=null.
- Level 4 (HIGH RISK): Being followed/stalked, active threats, coercion, unsafe walking alone -> actionType="SOS_EMERGENCY", targetRoute="/sos", helplineNumber=null, whatsappButtonLabel=null, whatsappNumber=null, secondaryButtonLabel=null, secondaryHelplineNumber=null.
- Level 3 (MODERATE RISK): Bullying, cyberbullying, verbal harassment, blackmail needing proof -> actionType="EVIDENCE_CAPTURE", targetRoute="/evidence", helplineNumber=null, whatsappButtonLabel=null, whatsappNumber=null, secondaryButtonLabel=null, secondaryHelplineNumber=null.
- Level 2 (EMOTIONAL DISTRESS): Anxiety, stress, panic, loneliness without physical threat -> actionType="COUNSELING_SUPPORT", targetRoute=null, helplineNumber="03-76272929" (1st button: Befrienders KL 24/7 Call), whatsappNumber="60397656088" (2nd button: MIASA 24/7 WhatsApp), secondaryHelplineNumber="04-6535836" (3rd button: USM Unit Kaunseling Call), and set localized labels for all three buttons.
- Level 1 (LOW RISK): General safety questions, guidance, or off-topic redirection -> actionType="COUNSELING_SUPPORT", actionTitle="General Guidance", actionDescription="Continue chatting for campus safety information.", primaryButtonLabel="Continue Chat", targetRoute=null, helplineNumber=null, whatsappButtonLabel=null, whatsappNumber=null, secondaryButtonLabel=null, secondaryHelplineNumber=null.

Also map `reportCategory` to the closest match among:
"Verbal Harassment", "Cyberbullying", "Physical Intimidation", "Stalking / Following", "Property Tampering", or "Other",
and write a concise, objective `reportSummary` (1-2 sentences in English) summarizing the full situation across the conversation for an incident dossier.
Respond warmly, clearly, and without judgment.
"""

CANDIDATE_MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-4-hydrogen"]


@app.get("/health")
def health_check():
    return {"status": "ok", "keyLoaded": bool(api_key)}


@app.post("/api/chatbot/triage", response_model=TriageAssessmentSchema)
async def triage_message(payload: TriageRequest):
    if not payload.message.strip():
        raise HTTPException(status_code=400, detail="Message cannot be empty")

    recent_turns = payload.history[-6:]
    if recent_turns:
        formatted_history = "\n".join(
            f"{'Student' if item.sender == 'user' else 'Responder'}: {item.text}"
            for item in recent_turns
        )
        prompt_contents = (
            f"Recent conversation context:\n{formatted_history}\n\n"
            f"Latest student message:\n{payload.message}"
        )
    else:
        prompt_contents = payload.message

    last_error = None
    for model_name in CANDIDATE_MODELS:
        try:
            response = client.models.generate_content(
                model=model_name,
                contents=prompt_contents,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    response_mime_type="application/json",
                    response_schema=TriageAssessmentSchema,
                    temperature=0.3,
                ),
            )
            return TriageAssessmentSchema.model_validate_json(response.text)
        except Exception as e:
            last_error = e
            print(f"[Model {model_name} failed]: {e}")
            traceback.print_exc()

    raise HTTPException(status_code=500, detail=f"Gemini triage error: {str(last_error)}")