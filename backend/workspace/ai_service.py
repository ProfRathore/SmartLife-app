import os
from google import genai


def generate_workspace_ai_reply(prompt: str, context_summary: str, mode: str = 'chat') -> str:
    api_key = os.environ.get('GEMINI_API_KEY', '').strip()
    if not api_key:
        raise RuntimeError('GEMINI_API_KEY is not configured on the backend server.')

    system_instruction = (
        'You are the SmartLife personal productivity assistant. Give concise, actionable advice '
        f'based on the user workspace context below (mode={mode}).\n\n{context_summary}'
    )

    client = genai.Client(api_key=api_key)
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=prompt,
        config={'system_instruction': system_instruction},
    )
    return (response.text or 'No response generated.').strip()
