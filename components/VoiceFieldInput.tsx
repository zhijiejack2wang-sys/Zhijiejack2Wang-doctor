
import React, { useState, useEffect } from 'react';
import { GoogleGenAI } from '@google/genai';

interface VoiceFieldInputProps {
  label: string;
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  type?: string;
  multiline?: boolean;
}

const VoiceFieldInput: React.FC<VoiceFieldInputProps> = ({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
  multiline = false
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setSupported(false);
    }
  }, []);

  const polishTextWithAI = async (rawText: string) => {
    setIsProcessing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `你是一个专业的医疗助手。请纠正以下口述文本中的错别字或医学术语错误（特别是内分泌相关词汇），使其表达通顺准确，但保留原意：\"${rawText}\"。只返回纠正后的纯文本。`,
      });
      const polished = response.text?.trim();
      if (polished) {
        onChange(polished);
      }
    } catch (err) {
      console.error("Medical polish failed", err);
      // Fallback to raw text if AI fails
      onChange(rawText);
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleListening = () => {
    if (isListening || isProcessing) return;

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
    };

    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      // Automatically clean up the transcript using Gemini for better medical accuracy
      await polishTextWithAI(transcript);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  };

  return (
    <div className="space-y-1 w-full">
      <label className="text-sm font-bold text-gray-600 ml-1">{label}</label>
      <div className="relative flex items-center">
        {multiline ? (
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-lg focus:ring-2 focus:ring-blue-500 focus:outline-none min-h-[100px] resize-none pr-14 ${isProcessing ? 'opacity-50' : ''}`}
            disabled={isProcessing}
          />
        ) : (
          <input
            type={type}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className={`w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-lg focus:ring-2 focus:ring-blue-500 focus:outline-none pr-14 ${isProcessing ? 'opacity-50' : ''}`}
            disabled={isProcessing}
          />
        )}
        
        {supported && (
          <button
            type="button"
            onClick={toggleListening}
            disabled={isProcessing}
            className={`absolute right-2 p-3 rounded-xl transition-all shadow-sm ${isListening ? 'bg-red-500 text-white scale-110 shadow-lg' : isProcessing ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-blue-100 text-blue-600 active:scale-95'}`}
            title="点击说话"
          >
            {isListening ? (
              <div className="flex space-x-1 px-1">
                <div className="w-1.5 h-4 bg-white rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-1.5 h-4 bg-white rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-1.5 h-4 bg-white rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
            ) : isProcessing ? (
              <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <span className="text-2xl">🎙️</span>
            )}
          </button>
        )}
      </div>
      {isListening && (
        <p className="text-xs text-red-500 font-bold ml-1 animate-pulse">陈医生正在倾听...</p>
      )}
      {isProcessing && (
        <p className="text-xs text-blue-500 font-bold ml-1 animate-pulse italic">陈医生正在整理您说的话...</p>
      )}
    </div>
  );
};

export default VoiceFieldInput;
