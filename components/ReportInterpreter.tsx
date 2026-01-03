
import React, { useState, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { decode, decodeAudioData } from '../services/audioUtils';

const ReportInterpreter: React.FC = () => {
  const [image, setImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [isListeningForCommand, setIsListeningForCommand] = useState(false);
  
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setImage(reader.result as string);
      setResult(null);
    };
    reader.readAsDataURL(file);
    // Reset inputs so same file can be selected again if needed
    e.target.value = '';
  };

  const startVoiceCommand = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('您的浏览器不支持语音指令。');
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.onstart = () => setIsListeningForCommand(true);
    recognition.onresult = (event: any) => {
      const command = event.results[0][0].transcript.toLowerCase();
      console.log('Voice Command Received:', command);
      
      if (command.includes('拍照') || command.includes('相机') || command.includes('take a photo')) {
        cameraInputRef.current?.click();
      } else if (command.includes('相册') || command.includes('上传') || command.includes('gallery') || command.includes('upload')) {
        galleryInputRef.current?.click();
      }
    };
    recognition.onend = () => setIsListeningForCommand(false);
    recognition.start();
  };

  const announceCompletion = async () => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: "陈医生已经为您分析完毕，解读结果已准备好，您可以查阅或点击右侧按钮听取详细建议。" }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioData) {
        const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start();
      }
    } catch (err) {
      console.error("Announcement failed", err);
    }
  };

  const analyzeReport = async () => {
    if (!image) return;
    setIsAnalyzing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const base64Data = image.split(',')[1];
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            { inlineData: { data: base64Data, mimeType: 'image/jpeg' } },
            { text: "作为陈医生，请详细解读这份化验单。重点指出异常项，解释其对身体的影响，并用温暖的语气给出生活建议。请将结果整理为一段适合朗读的连贯文字。" }
          ]
        }
      });
      const text = response.text || '未能识别。';
      setResult(text);
      // Voice feedback when complete
      await announceCompletion();
    } catch (err) {
      setResult('分析失败。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const readAloud = async () => {
    if (!result || isReading) return;
    setIsReading(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: `请用温暖和蔼的声音朗读以下内容：${result}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      }
      const ctx = audioContextRef.current;
      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioData) {
        const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => setIsReading(false);
        source.start();
      }
    } catch (err) {
      console.error(err);
      setIsReading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">
      <div className="bg-gradient-to-r from-blue-600 to-blue-400 p-6 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10">
          <h3 className="text-2xl font-black mb-1">报告智能读片</h3>
          <p className="text-blue-50 opacity-90 text-sm">陈医生为您语音解读每一项指标</p>
        </div>
        <div className="absolute top-0 right-0 p-4 text-7xl opacity-10">🔬</div>
      </div>

      <div className="flex flex-col gap-4">
        {!image ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <button 
                onClick={() => cameraInputRef.current?.click()}
                className="bg-white border-4 border-blue-50 rounded-[2rem] p-6 flex flex-col items-center justify-center gap-2 shadow-sm active:scale-95 transition-all group"
              >
                <div className="w-14 h-14 bg-blue-600 rounded-full flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform">📸</div>
                <span className="font-black text-gray-800">立即拍照</span>
              </button>
              <button 
                onClick={() => galleryInputRef.current?.click()}
                className="bg-white border-4 border-blue-50 rounded-[2rem] p-6 flex flex-col items-center justify-center gap-2 shadow-sm active:scale-95 transition-all group"
              >
                <div className="w-14 h-14 bg-indigo-500 rounded-full flex items-center justify-center text-2xl shadow-lg group-hover:scale-110 transition-transform">🖼️</div>
                <span className="font-black text-gray-800">从相册选</span>
              </button>
            </div>

            <div className="bg-white p-6 rounded-[2rem] border-2 border-dashed border-blue-100 flex flex-col items-center space-y-4">
              <button 
                onClick={startVoiceCommand}
                className={`w-full py-6 rounded-2xl flex flex-col items-center justify-center gap-2 transition-all shadow-lg ${isListeningForCommand ? 'bg-red-500 text-white animate-pulse' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
              >
                <span className="text-4xl">{isListeningForCommand ? '🛑' : '🎙️'}</span>
                <span className="font-black text-xl tracking-wider">点击说话 下达指令</span>
              </button>
              
              <div className="flex flex-col items-center text-center gap-2">
                <p className="text-gray-400 font-bold text-sm uppercase tracking-widest">您可以尝试这样说：</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-black border border-blue-100">“陈医生，帮我拍照”</span>
                  <span className="bg-blue-50 text-blue-600 px-3 py-1 rounded-full text-xs font-black border border-blue-100">“从相册上传报告”</span>
                </div>
              </div>
            </div>

            <input type="file" accept="image/*" capture="environment" className="hidden" ref={cameraInputRef} onChange={handleFileUpload} />
            <input type="file" accept="image/*" className="hidden" ref={galleryInputRef} onChange={handleFileUpload} />
          </div>
        ) : (
          <div className="w-full relative rounded-[2rem] overflow-hidden shadow-2xl border-4 border-white aspect-video">
            <img src={image} alt="Report" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end p-4">
               <button 
                  onClick={() => { setImage(null); setResult(null); }}
                  className="bg-white/20 backdrop-blur-md text-white px-6 py-2 rounded-full font-bold text-sm border border-white/30 active:scale-95 transition-all"
                >
                  重拍或更换
                </button>
            </div>
          </div>
        )}

        {image && !result && (
          <button
            onClick={analyzeReport}
            disabled={isAnalyzing}
            className="w-full bg-blue-600 text-white font-black py-6 rounded-[2rem] shadow-2xl active:scale-95 transition-all text-xl flex items-center justify-center gap-3 border-b-8 border-blue-800"
          >
            {isAnalyzing ? (
              <><div className="w-6 h-6 border-4 border-white border-t-transparent rounded-full animate-spin"></div>正在读片...</>
            ) : (
              <><span className="text-3xl">🔍</span> 立即分析报告内容</>
            )}
          </button>
        )}
      </div>

      {result && (
        <div className="bg-white p-8 rounded-[2.5rem] shadow-2xl border border-blue-50 space-y-6 relative animate-in zoom-in-95">
          <div className="flex items-center justify-between border-b border-gray-50 pb-4">
            <div className="flex items-center gap-3">
              <span className="text-3xl">👨‍⚕️</span>
              <div>
                <h4 className="font-black text-gray-800 text-xl">陈医生的解读</h4>
                <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">分析结果已生成</p>
              </div>
            </div>
            <button 
              onClick={readAloud}
              disabled={isReading}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${isReading ? 'bg-green-500 scale-110 shadow-green-200' : 'bg-blue-600 shadow-blue-200 shadow-lg'}`}
            >
              {isReading ? (
                <div className="flex gap-1">
                  <div className="w-1 h-4 bg-white animate-bounce" style={{animationDelay:'0ms'}}></div>
                  <div className="w-1 h-4 bg-white animate-bounce" style={{animationDelay:'150ms'}}></div>
                  <div className="w-1 h-4 bg-white animate-bounce" style={{animationDelay:'300ms'}}></div>
                </div>
              ) : (
                <span className="text-white text-2xl">🔊</span>
              )}
            </button>
          </div>
          
          <div className="text-gray-700 leading-relaxed whitespace-pre-wrap text-xl font-medium tracking-tight">
            {result}
          </div>

          {isReading && (
            <div className="bg-green-50 text-green-700 p-4 rounded-2xl flex items-center gap-3 border border-green-100 animate-pulse">
              <span className="text-xl">📢</span>
              <span className="font-bold">正在为您朗读，请仔细聆听...</span>
            </div>
          )}

          <div className="bg-orange-50 p-4 rounded-2xl border border-orange-100">
            <p className="text-orange-800 text-xs font-bold leading-tight flex gap-2">
              <span className="shrink-0">⚠️</span> 
              温馨提示：陈医生的解读仅供参考，若数值异常严重，请务必及时前往医院面见您的主治医生。
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReportInterpreter;
