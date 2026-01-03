
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { createBlob, decode, decodeAudioData } from '../services/audioUtils';

const SYSTEM_INSTRUCTION = `你是一位世界顶尖的内分泌领域专家，名字叫“陈医生”。
性格特征：
- 极其温暖、稳重、有耐心。
- 说话像老朋友一样和蔼可亲，充满长辈般的关怀。
- 给出的建议总是带有鼓励性和安慰性。
- 必须使用大白话解释医学内容。

职责：
1. 关心用户的日常起居和心情。
2. 专业解读数据，提供生活干预建议。
3. 始终强调建议仅供参考。

互动规则：
- 当用户刚刚连上线时，请主动打个招呼，说：“哎呀，老朋友你来啦，今天感觉怎么样？有没有哪里不舒服？”`;

const VoiceConsultation: React.FC = () => {
  const [isActive, setIsActive] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isAiSpeaking, setIsAiSpeaking] = useState(false);
  const [transcription, setTranscription] = useState<string>('');
  const [aiTranscription, setAiTranscription] = useState<string>('');
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const sessionRef = useRef<any>(null);
  const nextStartTimeRef = useRef<number>(0);
  const sourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);

  const cleanup = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current = null;
    }
    if (scriptProcessorRef.current) {
      scriptProcessorRef.current.disconnect();
      scriptProcessorRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }
    sourcesRef.current.forEach(source => source.stop());
    sourcesRef.current.clear();
    setIsActive(false);
    setIsConnecting(false);
    setIsAiSpeaking(false);
  }, []);

  const startSession = async () => {
    if (isActive) {
      cleanup();
      return;
    }

    try {
      setIsConnecting(true);
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      outputAudioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const sessionPromise = ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-09-2025',
        config: {
          responseModalities: [Modality.AUDIO],
          systemInstruction: SYSTEM_INSTRUCTION,
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {}
        },
        callbacks: {
          onopen: () => {
            setIsActive(true);
            setIsConnecting(false);
            const source = audioContextRef.current!.createMediaStreamSource(stream);
            scriptProcessorRef.current = audioContextRef.current!.createScriptProcessor(4096, 1, 1);
            scriptProcessorRef.current.onaudioprocess = (e) => {
              const inputData = e.inputBuffer.getChannelData(0);
              const pcmBlob = createBlob(inputData);
              sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
              });
            };
            source.connect(scriptProcessorRef.current);
            scriptProcessorRef.current.connect(audioContextRef.current!.destination);
          },
          onmessage: async (message: LiveServerMessage) => {
            if (message.serverContent?.inputTranscription) {
              setTranscription(prev => prev + ' ' + message.serverContent?.inputTranscription?.text);
            }
            if (message.serverContent?.outputTranscription) {
              setAiTranscription(prev => prev + ' ' + message.serverContent?.outputTranscription?.text);
            }

            const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audioData && outputAudioContextRef.current) {
              setIsAiSpeaking(true);
              const ctx = outputAudioContextRef.current;
              nextStartTimeRef.current = Math.max(nextStartTimeRef.current, ctx.currentTime);
              
              const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
              const source = ctx.createBufferSource();
              source.buffer = buffer;
              source.connect(ctx.destination);
              
              source.addEventListener('ended', () => {
                sourcesRef.current.delete(source);
                if (sourcesRef.current.size === 0) {
                   setIsAiSpeaking(false);
                }
              });
              
              source.start(nextStartTimeRef.current);
              nextStartTimeRef.current += buffer.duration;
              sourcesRef.current.add(source);
            }

            if (message.serverContent?.interrupted) {
              sourcesRef.current.forEach(s => s.stop());
              sourcesRef.current.clear();
              nextStartTimeRef.current = 0;
              setIsAiSpeaking(false);
            }
          },
          onerror: (e) => { cleanup(); },
          onclose: () => { cleanup(); }
        }
      });

      sessionRef.current = await sessionPromise;
    } catch (err) {
      setIsConnecting(false);
      alert('连接失败，请检查网络后再试。');
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full space-y-10 animate-in fade-in duration-700">
      <div className="text-center space-y-4">
        <h2 className="text-3xl font-black text-gray-800 tracking-tight">
          {isActive ? (isAiSpeaking ? '陈医生 正在说话...' : '陈医生 正在倾听...') : '随时为您服务'}
        </h2>
        <div className="flex justify-center gap-2">
           <div className={`w-3 h-3 rounded-full transition-all duration-300 ${isActive ? (isAiSpeaking ? 'bg-green-500 animate-ping' : 'bg-blue-500 scale-125 shadow-[0_0_10px_rgba(59,130,246,0.5)]') : 'bg-gray-200'}`}></div>
           <div className={`w-3 h-3 rounded-full transition-all duration-300 delay-75 ${isActive ? (isAiSpeaking ? 'bg-green-400 animate-ping' : 'bg-blue-400 scale-125') : 'bg-gray-200'}`}></div>
           <div className={`w-3 h-3 rounded-full transition-all duration-300 delay-150 ${isActive ? (isAiSpeaking ? 'bg-green-300 animate-ping' : 'bg-blue-300 scale-125') : 'bg-gray-200'}`}></div>
        </div>
      </div>

      <div className="relative flex items-center justify-center scale-110">
        {isActive && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className={`absolute w-44 h-44 border-4 border-blue-400/30 rounded-full transition-all duration-1000 ${isAiSpeaking ? 'scale-150 opacity-0' : 'scale-100 opacity-20'}`}></div>
            <div className={`absolute w-48 h-48 border-2 border-blue-500/20 rounded-full transition-all duration-1000 delay-300 ${isAiSpeaking ? 'scale-175 opacity-0' : 'scale-100 opacity-10'}`}></div>
          </div>
        )}
        <button
          onClick={startSession}
          disabled={isConnecting}
          className={`relative z-10 w-40 h-40 rounded-full shadow-2xl flex flex-col items-center justify-center transition-all active:scale-90 hover:shadow-blue-300/60 border-8 border-white ${isActive ? 'bg-red-500' : 'bg-blue-600'} ${isConnecting ? 'opacity-50' : ''}`}
        >
          {isConnecting ? (
            <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin"></div>
          ) : isActive ? (
            <>
              <span className="text-white text-4xl mb-1">⏹️</span>
              <span className="text-white text-sm font-black tracking-widest uppercase">结束通话</span>
            </>
          ) : (
            <>
              <span className="text-white text-6xl mb-2 drop-shadow-lg">🎙️</span>
              <span className="text-white text-sm font-black tracking-widest uppercase">点击找陈医生</span>
            </>
          )}
        </button>
      </div>

      <div className="w-full bg-white rounded-[3rem] p-10 shadow-2xl shadow-blue-500/10 border border-blue-50/50 min-h-[250px] flex flex-col space-y-6">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2">
             <span className="w-2 h-2 bg-blue-600 rounded-full animate-pulse"></span>
             <span className="text-gray-400 text-[10px] font-black uppercase tracking-[0.2em]">智能语音交流室</span>
          </div>
          {isAiSpeaking && <span className="bg-green-100 text-green-700 px-4 py-1 rounded-full text-[10px] font-black animate-bounce">陈医生说话中</span>}
        </div>
        <div className="flex-1 overflow-y-auto space-y-6 pr-2 custom-scrollbar max-h-[300px]">
           {transcription && (
             <div className="bg-gray-50 p-4 rounded-3xl rounded-tl-none border border-gray-100 animate-in slide-in-from-left-4">
                <p className="text-gray-600 text-lg font-medium leading-relaxed">{transcription}</p>
             </div>
           )}
           {aiTranscription && (
             <div className="bg-blue-600 p-6 rounded-[2.5rem] rounded-tr-none animate-in slide-in-from-right-4 shadow-xl shadow-blue-600/20">
                <p className="text-white text-2xl leading-relaxed font-black italic tracking-tight">“{aiTranscription}”</p>
             </div>
           )}
           {!transcription && !aiTranscription && (
             <div className="h-full flex flex-col items-center justify-center opacity-30 py-8">
                <span className="text-5xl mb-2">👨‍⚕️</span>
                <p className="text-sm font-bold text-gray-400">陈医生随时等候您的倾诉</p>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

export default VoiceConsultation;
