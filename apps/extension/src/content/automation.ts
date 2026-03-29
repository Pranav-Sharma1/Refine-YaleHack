export async function executeModelSwap(targetModel: 'free' | 'gpt4'): Promise<boolean> {
  try {
    const hostname = window.location.hostname;

    if (hostname.includes("chatgpt.com")) {
      // Find the model selector - usually a specific button
      const modelPicker = document.querySelector('button[data-testid="model-selector-dropdown"]') as HTMLElement;
      if (modelPicker) {
        modelPicker.click();
      
        await new Promise(r => setTimeout(r, 300));

        // Look for the "GPT-4o mini" option
        const options = document.querySelectorAll('button[role="menuitem"], [role="option"]');
        for (const opt of options) {
          const text = opt.textContent?.toLowerCase() || '';
          if (targetModel === 'free' && text.includes('gpt-4o mini')) {
            (opt as HTMLElement).click();
        return true;
      }
    } 
      }
    }
    
    else if (hostname.includes("claude.ai")) {
      const btn = Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Model'));
      if (btn) {
        btn.click();
        await new Promise(r => setTimeout(r, 200));
        const item = Array.from(document.querySelectorAll('*')).find(el => el.textContent?.includes('Haiku'));
        if (item) {
          (item as HTMLElement).click();
          return true;
        }
      }
    }

    else if (hostname.includes("gemini.google.com")) {
      // Gemini usually has a dropdown
      const trigger = document.querySelector('.model-selector');
      if (trigger) {
        (trigger as HTMLElement).click();
        await new Promise(r => setTimeout(r, 200));
        const item = Array.from(document.querySelectorAll('*')).find(el => el.textContent?.includes('Flash'));
        if (item) {
          (item as HTMLElement).click();
          return true;
        }
      }
    }
  } catch (e) {
    console.error("[EcoPrompt] Model swap failed:", e);
  }
  return false;
}

