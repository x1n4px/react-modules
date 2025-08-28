import React, { useEffect, useRef } from "react";
import "../index.css";

const Index = () => {
  const inputTextRef = useRef(null);
  const outputTextRef = useRef(null);
  const sourceLangRef = useRef(null);
  const targetLangRef = useRef(null);
  const micButtonRef = useRef(null);
  const copyButtonRef = useRef(null);
  const speakerButtonRef = useRef(null);
  const swapButtonRef = useRef(null);
  const apiWarningRef = useRef(null);

  useEffect(() => {
    class GoogleTranslator {
      static SUPPORTED_LANGUAGES = ["en", "es", "fr", "de", "it", "pt", "ru", "ja", "zh"];

      static FULL_LANGUAGES_CODES = {
        es: "es-ES",
        en: "en-US",
        fr: "fr-FR",
        de: "de-DE",
        it: "it-IT",
        pt: "pt-PT",
        ru: "ru-RU",
        ja: "ja-JP",
        zh: "zh-CN",
      };

      static DEFAULT_SOURCE_LANGUAGE = "es";
      static DEFAULT_TARGET_LANGUAGE = "en";

      constructor() {
        this.inputText = inputTextRef.current;
        this.outputText = outputTextRef.current;
        this.sourceLanguage = sourceLangRef.current;
        this.targetLanguage = targetLangRef.current;
        this.micButton = micButtonRef.current;
        this.copyButton = copyButtonRef.current;
        this.speakerButton = speakerButtonRef.current;
        this.swapLanguagesButton = swapButtonRef.current;
        this.apiWarning = apiWarningRef.current;

        this.translationTimeout = null;
        this.currentTranslator = null;
        this.currentTranslatorKey = null;
        this.currentDetector = null;

        this.targetLanguage.value = GoogleTranslator.DEFAULT_TARGET_LANGUAGE;

        this.checkAPISupport();
        this.setupEventListeners();
      }

      checkAPISupport() {
        this.hasNativeTranslator = "Translator" in window;
        this.hasNativeDetector = "LanguageDetector" in window;

        if (!this.hasNativeTranslator || !this.hasNativeDetector) {
          console.warn("APIs nativas de traducción NO disponibles.");
          this.apiWarning.style.display = "block";
          return false;
        }
        console.log("✅ APIs nativas de IA disponibles");
        return true;
      }

      setupEventListeners() {
        this.inputText.addEventListener("input", () => this.debounceTranslate());
        this.sourceLanguage.addEventListener("change", () => this.translate());
        this.targetLanguage.addEventListener("change", () => this.translate());
        this.swapLanguagesButton.addEventListener("click", () => this.swapLanguages());
        this.micButton.addEventListener("click", () => this.startVoiceRecognition());
        this.speakerButton.addEventListener("click", () => this.speakTranslation());
        this.copyButton.addEventListener("click", () => {
          navigator.clipboard.writeText(this.outputText.textContent || "");
        });
      }

      debounceTranslate() {
        clearTimeout(this.translationTimeout);
        this.translationTimeout = setTimeout(() => this.translate(), 500);
      }

      async translate() {
        const text = this.inputText.value.trim();
        if (!text) {
          this.outputText.textContent = "";
          return;
        }
        this.outputText.textContent = "Traduciendo...";

        if (this.sourceLanguage.value === "auto") {
          const detectedLanguage = await this.detectLanguage(text);
          const autoOption = this.sourceLanguage.querySelector('option[value="auto"]');
          if (autoOption) autoOption.textContent = `Detectar idioma (${detectedLanguage})`;
        }

        try {
          const translation = await this.getTranslation(text);
          this.outputText.textContent = translation;
        } catch (error) {
          console.error(error);
          this.outputText.textContent =
            "¡Error! No tienes soporte nativo a la API de traducción con IA";
        }
      }

      async getTranslation(text) {
        const sourceLanguage =
          this.sourceLanguage.value === "auto" ? await this.detectLanguage(text) : this.sourceLanguage.value;
        const targetLanguage = this.targetLanguage.value;

        if (sourceLanguage === targetLanguage) return text;

        try {
          const status = await window.Translator.availability({ sourceLanguage, targetLanguage });
          if (status === "unavailable") throw new Error("Traducción no disponible");
        } catch {
          throw new Error("Traducción no disponible");
        }

        const translatorKey = `${sourceLanguage}-${targetLanguage}`;
        if (!this.currentTranslator || this.currentTranslatorKey !== translatorKey) {
          this.currentTranslator = await window.Translator.create({
            sourceLanguage,
            targetLanguage,
            monitor: (monitor) => {
              monitor.addEventListener("downloadprogress", (e) => {
                this.outputText.innerHTML = `<span class="loading">Descargando modelo: ${Math.floor(
                  e.loaded * 100
                )}%</span>`;
              });
            },
          });
        }

        this.currentTranslatorKey = translatorKey;
        return await this.currentTranslator.translate(text);
      }

      async detectLanguage(text) {
        try {
          if (!this.currentDetector) {
            this.currentDetector = await window.LanguageDetector.create({
              expectedInputLanguages: GoogleTranslator.SUPPORTED_LANGUAGES,
            });
          }
          const results = await this.currentDetector.detect(text);
          return results[0]?.detectedLanguage ?? GoogleTranslator.DEFAULT_SOURCE_LANGUAGE;
        } catch {
          return GoogleTranslator.DEFAULT_SOURCE_LANGUAGE;
        }
      }

      async swapLanguages() {
        if (this.sourceLanguage.value === "auto") {
          this.sourceLanguage.value = await this.detectLanguage(this.inputText.value);
        }
        const temp = this.sourceLanguage.value;
        this.sourceLanguage.value = this.targetLanguage.value;
        this.targetLanguage.value = temp;
        this.inputText.value = this.outputText.textContent;
        this.outputText.textContent = "";
        if (this.inputText.value.trim()) this.translate();
      }

      getFullLanguageCode(code) {
        return GoogleTranslator.FULL_LANGUAGES_CODES[code] ?? GoogleTranslator.DEFAULT_SOURCE_LANGUAGE;
      }

      async startVoiceRecognition() {
        const SpeechRecognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
        if (!SpeechRecognition) return;
        const recognition = new SpeechRecognition();
        recognition.lang = this.getFullLanguageCode(this.sourceLanguage.value);
        recognition.onresult = (event) => {
          const [{ transcript }] = event.results[0];
          this.inputText.value = transcript;
          this.translate();
        };
        recognition.start();
      }

      speakTranslation() {
        if (!("speechSynthesis" in window)) return;
        const text = this.outputText.textContent;
        if (!text) return;
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = this.getFullLanguageCode(this.targetLanguage.value);
        utterance.rate = 0.8;
        window.speechSynthesis.speak(utterance);
      }
    }

    new GoogleTranslator();
  }, []);

  return (
    <div className="container">
      <header className="header">
        <div className="header-content">
          <div className="logo">
            <span className="google-g">G</span>
            <span className="google-o1">o</span>
            <span className="google-o2">o</span>
            <span className="google-g">g</span>
            <span className="google-l">l</span>
            <span className="google-e">e</span>
            <span className="traductor">Traductor</span>
          </div>
        </div>
      </header>

      <div ref={apiWarningRef} id="apiWarning" className="api-warning" style={{ display: "none" }}>
        ⚠️ APIs nativas de traducción no disponibles. Funcionalidad limitada.
      </div>

      <section className="language-selection">
        <div className="source-language">
          <select ref={sourceLangRef} id="sourceLanguage">
            <option value="auto">Detectar idioma</option>
            <option value="en">Inglés</option>
            <option value="es">Español</option>
            <option value="fr">Francés</option>
            <option value="de">Alemán</option>
            <option value="it">Italiano</option>
            <option value="pt">Portugués</option>
            <option value="ru">Ruso</option>
            <option value="ja">Japonés</option>
            <option value="zh">Chino</option>
          </select>
        </div>

        <button ref={swapButtonRef} className="swap-languages icon-button" id="swapLanguages">
          <span className="material-symbols-outlined">swap_horiz</span>
        </button>

        <div className="target-language">
          <select ref={targetLangRef} id="targetLanguage">
            <option value="en">Inglés</option>
            <option value="es">Español</option>
            <option value="fr">Francés</option>
            <option value="de">Alemán</option>
            <option value="it">Italiano</option>
            <option value="pt">Portugués</option>
            <option value="ru">Ruso</option>
            <option value="ja">Japonés</option>
            <option value="zh">Chino</option>
          </select>
        </div>
      </section>

      <main className="translation-area">
        <section className="input-section">
          <div className="textarea-container">
            <textarea ref={inputTextRef} id="inputText" placeholder="Introduce el texto" maxLength={5000}></textarea>
          </div>
          <footer className="input-controls">
            <button ref={micButtonRef} className="icon-button mic-button" id="micButton">
              <span className="material-symbols-outlined">mic</span>
            </button>
          </footer>
        </section>

        <section className="output-section">
          <div className="textarea-container">
            <output ref={outputTextRef} id="outputText"></output>
            <footer className="output-controls">
              <button ref={copyButtonRef} className="icon-button copy-button" id="copyButton">
                <span className="material-symbols-outlined">content_copy</span>
              </button>
              <button ref={speakerButtonRef} className="icon-button speaker-button" id="speakerButton">
                <span className="material-symbols-outlined">volume_up</span>
              </button>
            </footer>
          </div>
        </section>
      </main>
    </div>
  );
};

export default Index;
