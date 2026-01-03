
import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type, Modality } from '@google/genai';
import { decode, decodeAudioData } from '../services/audioUtils';
import VoiceFieldInput from './VoiceFieldInput';

interface Record {
  id: string;
  date: string;
  type: string;
  value: string;
  status: 'normal' | 'high' | 'low';
  notes?: string;
}

interface Reminder {
  id: string;
  title: string;
  time: string;
  type: 'medication' | 'checkup';
}

const HealthRecords: React.FC = () => {
  const [records, setRecords] = useState<Record[]>(() => {
    const saved = localStorage.getItem('endo_records');
    return saved ? JSON.parse(saved) : [
      { id: '1', date: '2023-11-20', type: '空腹血糖', value: '6.2 mmol/L', status: 'normal' },
      { id: '2', date: '2023-11-15', type: '糖化血红蛋白', value: '7.1%', status: 'high' },
    ];
  });

  const [reminders, setReminders] = useState<Reminder[]>(() => {
    const saved = localStorage.getItem('endo_reminders');
    return saved ? JSON.parse(saved) : [
      { id: 'r1', title: '餐后2小时血糖监测', time: '13:30', type: 'checkup' },
      { id: 'r2', title: '服用二甲双胍', time: '18:00', type: 'medication' },
    ];
  });

  const [isAdding, setIsAdding] = useState(false);
  const [isSmartRecording, setIsSmartRecording] = useState(false);
  const [isReminderRecording, setIsReminderRecording] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [isReadingStatus, setIsReadingStatus] = useState(false);
  const [readingRecordId, setReadingRecordId] = useState<string | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<Record | null>(null);
  
  const [newType, setNewType] = useState('');
  const [newValue, setNewValue] = useState('');
  const [newNotes, setNewNotes] = useState('');

  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    localStorage.setItem('endo_records', JSON.stringify(records));
  }, [records]);

  useEffect(() => {
    localStorage.setItem('endo_reminders', JSON.stringify(reminders));
  }, [reminders]);

  const speakConfirmation = async (text: string) => {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: text.startsWith('陈医生') ? text : `陈医生说：${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });
      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioData) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const ctx = audioContextRef.current;
        const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.start();
      }
    } catch (e) { console.error(e); }
  };

  const readRecordAloud = async (record: Record) => {
    if (readingRecordId) return;
    setReadingRecordId(record.id);

    // Warm, personalized Dr. Chen feedback
    const greeting = "老人家，陈医生来帮您念念。";
    const statusFeedback = record.status === 'normal' 
      ? "瞧瞧，这个指标多标准啊，您最近一定很听话，按时吃饭运动了，真为您高兴！" 
      : "这个数儿稍微有点高了，您别着急，也别心理压力太大，咱们平时饮食稍微注意点，多走两步，下次肯定能降下来。";
    const textToRead = `${greeting}在${record.date}，您的${record.type}是${record.value}。${statusFeedback}`;

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: textToRead }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });

      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioData) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const ctx = audioContextRef.current;
        const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => setReadingRecordId(null);
        source.start();
      } else {
        setReadingRecordId(null);
      }
    } catch (e) {
      console.error(e);
      setReadingRecordId(null);
    }
  };

  const handleReadStatusBriefing = async () => {
    if (isReadingStatus) return;
    setIsReadingStatus(true);
    
    const statusText = "老李头，我是陈医生。看到您今天的指标平稳，我这心里就踏实多了。您上次来找我随访是3天前，一定要继续保持良好的作息，我会一直在这儿守着您的健康。";
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: "gemini-2.5-flash-preview-tts",
        contents: [{ parts: [{ text: statusText }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } } },
        },
      });
      
      const audioData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (audioData) {
        if (!audioContextRef.current) {
          audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
        }
        const ctx = audioContextRef.current;
        const buffer = await decodeAudioData(decode(audioData), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);
        source.onended = () => setIsReadingStatus(false);
        source.start();
      } else {
        setIsReadingStatus(false);
      }
    } catch (e) {
      console.error(e);
      setIsReadingStatus(false);
    }
  };

  const handleAddRecord = () => {
    if (!newType || !newValue) return;
    const newEntry: Record = {
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      type: newType,
      value: newValue,
      status: newValue.includes('高') || parseFloat(newValue) > 7.0 ? 'high' : 'normal',
      notes: newNotes
    };
    setRecords([newEntry, ...records]);
    resetForm();
    speakConfirmation(`好的，我已经帮您把这条${newType}记录存好了。`);
  };

  const resetForm = () => {
    setNewType('');
    setNewValue('');
    setNewNotes('');
    setIsAdding(false);
  };

  const startSmartVoiceEntry = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.onstart = () => setIsSmartRecording(true);
    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      await parseRecordWithAI(transcript);
    };
    recognition.onend = () => setIsSmartRecording(false);
    recognition.start();
  };

  const startVoiceReminder = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.onstart = () => setIsReminderRecording(true);
    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript;
      await handleReminderVoiceCommand(transcript);
    };
    recognition.onend = () => setIsReminderRecording(false);
    recognition.start();
  };

  const parseRecordWithAI = async (text: string) => {
    setIsParsing(true);
    setIsAdding(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `你是一个健康记录助手。请从这段话中提取记录项、数值和备注：\"${text}\"。返回JSON。
        例子：\"测了血糖6.5\" -> { "type": "空腹血糖", "value": "6.5 mmol/L", "notes": "" }`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              value: { type: Type.STRING },
              notes: { type: Type.STRING }
            },
            required: ['type', 'value']
          }
        }
      });
      const data = JSON.parse(response.text || '{}');
      setNewType(data.type || '');
      setNewValue(data.value || '');
      setNewNotes(data.notes || '');
    } catch (err) { console.error(err); } finally { setIsParsing(false); }
  };

  const handleReminderVoiceCommand = async (text: string) => {
    setIsParsing(true);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
      const prompt = `你是一位名为“陈医生”的健康助手。请分析用户的语音指令并操作提醒事项列表。
      
用户指令: "${text}"
当前提醒事项列表: ${JSON.stringify(reminders)}

任务：
1. 判断用户的意图是“添加 (ADD)”还是“删除 (DELETE)”。
2. 如果是删除，请根据时间或内容找到列表中的对应项并返回其ID。
3. 如果是添加，请提取标题、时间（HH:mm格式）和类型（'medication' 药物或 'checkup' 检查）。
4. 编写一段温暖的“陈医生”口吻的回应。

返回JSON格式：
{
  "action": "ADD" | "DELETE" | "UNKNOWN",
  "reminder": { "title": "...", "time": "HH:mm", "type": "medication" | "checkup" },
  "targetId": "...",
  "message": "..."
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              action: { type: Type.STRING, enum: ['ADD', 'DELETE', 'UNKNOWN'] },
              reminder: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  time: { type: Type.STRING },
                  type: { type: Type.STRING, enum: ['medication', 'checkup'] }
                }
              },
              targetId: { type: Type.STRING },
              message: { type: Type.STRING }
            },
            required: ['action', 'message']
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      
      if (result.action === 'ADD' && result.reminder) {
        const newRem: Reminder = {
          id: Date.now().toString(),
          ...result.reminder
        };
        setReminders(prev => [...prev, newRem].sort((a, b) => a.time.localeCompare(b.time)));
        speakConfirmation(result.message);
      } else if (result.action === 'DELETE' && result.targetId) {
        setReminders(prev => prev.filter(r => r.id !== result.targetId));
        speakConfirmation(result.message);
      } else {
        speakConfirmation(result.message || "对不起，老人家，我没听清您的意思，您能再说一遍吗？");
      }
    } catch (err) {
      console.error(err);
      speakConfirmation("陈医生刚才走神了，没听明白，咱们再试一次好吗？");
    } finally {
      setIsParsing(false);
    }
  };

  const deleteReminder = (id: string) => {
    const reminderToDelete = reminders.find(r => r.id === id);
    if (reminderToDelete) {
      setReminders(reminders.filter(r => r.id !== id));
      speakConfirmation(`好的，这条关于“${reminderToDelete.title}”的提醒已经取消了，陈医生已经帮您处理好了，请放心。`);
    }
  };

  const requestDeleteRecord = (record: Record) => {
    setRecordToDelete(record);
    speakConfirmation(`老人家，您确定要删掉这条 ${record.date} 的 ${record.type} 记录吗？删掉以后可就找不回来了。`);
  };

  const confirmDeleteRecord = () => {
    if (recordToDelete) {
      const type = recordToDelete.type;
      setRecords(records.filter(r => r.id !== recordToDelete.id));
      setRecordToDelete(null);
      speakConfirmation(`好的，已经帮您清理干净了，那条 ${type} 记录不再出现了。`);
    }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500 pb-10">
      {/* Profile Header */}
      <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 relative overflow-hidden">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center text-3xl shadow-inner border-2 border-white">👴</div>
            <div>
              <h3 className="text-xl font-bold text-gray-800">老李头</h3>
              <p className="text-gray-500 text-sm font-medium">68岁 | 糖尿病2型 (10年病史)</p>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-green-50 p-3 rounded-2xl border border-green-100 relative">
            <div className="flex justify-between items-start mb-1">
              <span className="text-[10px] text-green-600 font-black uppercase tracking-widest">今日状态</span>
              <button 
                onClick={handleReadStatusBriefing}
                disabled={isReadingStatus}
                className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${isReadingStatus ? 'bg-green-500 shadow-md' : 'bg-green-100 text-green-600 active:scale-90'}`}
                title="听陈医生解读"
              >
                {isReadingStatus ? (
                  <div className="flex gap-0.5">
                    <div className="w-0.5 h-2 bg-white animate-bounce" style={{animationDelay: '0ms'}}></div>
                    <div className="w-0.5 h-2 bg-white animate-bounce" style={{animationDelay: '150ms'}}></div>
                    <div className="w-0.5 h-2 bg-white animate-bounce" style={{animationDelay: '300ms'}}></div>
                  </div>
                ) : (
                  <span className="text-sm">🔊</span>
                )}
              </button>
            </div>
            <p className="text-green-800 font-black text-lg">指标平稳</p>
          </div>

          <div className="bg-blue-50 p-3 rounded-2xl border border-blue-100">
            <span className="text-[10px] text-blue-600 font-black uppercase tracking-widest">上次随访</span>
            <p className="text-blue-800 font-black text-lg">3天前</p>
          </div>
        </div>
        
        {isReadingStatus && (
          <div className="mt-3 bg-blue-600 text-white p-3 rounded-xl text-xs font-bold animate-in slide-in-from-top-2 flex items-center gap-2">
            <span className="animate-pulse">👨‍⚕️</span>
            正在播放陈医生的健康简报...
          </div>
        )}
      </div>

      {/* Main Action Buttons */}
      <div className="grid grid-cols-2 gap-4">
        <button 
          onClick={startSmartVoiceEntry}
          className={`group flex flex-col items-center justify-center gap-3 py-10 rounded-[2.5rem] font-black transition-all shadow-2xl active:scale-95 border-4 border-white ${isSmartRecording ? 'bg-red-500 text-white animate-pulse' : 'bg-blue-600 text-white pulse'}`}
        >
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <span className="text-5xl">{isSmartRecording ? '🛑' : '🎙️'}</span>
          </div>
          <span className="text-lg tracking-tight">智能记指标</span>
        </button>
        <button 
          onClick={startVoiceReminder}
          className={`group flex flex-col items-center justify-center gap-3 py-10 rounded-[2.5rem] font-black transition-all shadow-2xl active:scale-95 border-4 border-white ${isReminderRecording ? 'bg-orange-500 text-white animate-pulse' : 'bg-indigo-600 text-white pulse'}`}
        >
          <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <span className="text-5xl">{isReminderRecording ? '🛑' : '⏰'}</span>
          </div>
          <span className="text-lg tracking-tight">语音管提醒</span>
        </button>
      </div>

      {/* Reminder Section */}
      <div className="space-y-4">
        <h4 className="font-black text-gray-800 px-2 text-lg flex items-center gap-2">
          <span>🔔</span> 今日提醒事项
        </h4>
        <div className="space-y-3">
          {reminders.length === 0 ? (
            <div className="bg-gray-50 border-2 border-dashed border-gray-200 rounded-3xl p-8 text-center">
              <span className="text-4xl opacity-20 grayscale block mb-2">🔕</span>
              <p className="text-gray-400 font-bold">今天暂时没有提醒</p>
            </div>
          ) : (
            reminders.map(rem => (
              <div key={rem.id} className="bg-white p-4 rounded-3xl shadow-sm border border-gray-50 flex items-center justify-between animate-in fade-in zoom-in-95">
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-2xl ${rem.type === 'medication' ? 'bg-orange-100 text-orange-600' : 'bg-blue-100 text-blue-600'}`}>
                    {rem.type === 'medication' ? '💊' : '⏰'}
                  </div>
                  <div>
                    <p className="text-2xl font-black text-gray-800">{rem.time}</p>
                    <p className="font-bold text-gray-500">{rem.title}</p>
                  </div>
                </div>
                <button 
                  onClick={() => deleteReminder(rem.id)}
                  className="w-10 h-10 rounded-full bg-gray-50 text-gray-300 flex items-center justify-center active:bg-red-50 active:text-red-500 transition-colors"
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Record Form */}
      {isAdding && (
        <div className="bg-white p-6 rounded-[2.5rem] shadow-2xl border-2 border-blue-100 animate-in zoom-in-95 duration-200 space-y-5 relative">
          {isParsing && (
            <div className="absolute inset-0 bg-white/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center rounded-[2.5rem]">
              <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-2"></div>
              <p className="font-bold text-blue-800">陈医生正在为您记录...</p>
            </div>
          )}
          <div className="flex justify-between items-center mb-1">
            <h4 className="font-black text-xl text-gray-800">确认健康记录</h4>
            <button onClick={resetForm} className="bg-gray-100 p-2 rounded-full text-gray-400">✕</button>
          </div>
          <VoiceFieldInput label="记录项目" value={newType} onChange={setNewType} placeholder="例如：血糖" />
          <VoiceFieldInput label="测量结果" value={newValue} onChange={setNewValue} placeholder="例如：6.5" />
          <VoiceFieldInput label="您的感受" value={newNotes} onChange={setNewNotes} placeholder="可选" multiline />
          <div className="pt-2 flex gap-3">
            <button onClick={resetForm} className="flex-1 bg-gray-100 text-gray-600 font-black py-4 rounded-2xl">取消</button>
            <button onClick={handleAddRecord} className="flex-[2] bg-blue-600 text-white font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all border-b-4 border-blue-800">确 认 保 存</button>
          </div>
        </div>
      )}

      {/* History Section */}
      <div className="space-y-4">
        <h4 className="font-black text-gray-800 flex items-center justify-between px-2 text-lg">
          <span>历史记录</span>
          <button onClick={() => setIsAdding(true)} className="text-blue-600 text-xs font-black bg-white px-4 py-2 rounded-full border border-blue-100 shadow-sm">+ 手动记</button>
        </h4>
        <div className="space-y-3">
          {records.map(record => (
            <div key={record.id} className="bg-white p-5 rounded-3xl shadow-sm border border-gray-50 flex items-center justify-between group relative overflow-hidden">
              <div className="flex items-center gap-4">
                <div className={`w-3 h-12 rounded-full ${record.status === 'normal' ? 'bg-green-400' : 'bg-red-400'}`}></div>
                <div>
                  <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest">{record.date}</p>
                  <p className="font-black text-gray-800 text-xl">{record.type}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-2 z-10">
                <div className="text-right mr-2">
                  <p className={`text-2xl font-black ${record.status === 'normal' ? 'text-green-600' : 'text-red-600'}`}>{record.value}</p>
                </div>
                
                <div className="flex items-center gap-2">
                  {/* Read Aloud Button */}
                  <button 
                    onClick={() => readRecordAloud(record)}
                    disabled={readingRecordId !== null}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-lg active:scale-90 ${readingRecordId === record.id ? 'bg-blue-600 ring-4 ring-blue-100' : 'bg-blue-100 text-blue-600 hover:bg-blue-200'}`}
                    title="听陈医生念"
                  >
                    {readingRecordId === record.id ? (
                      <div className="flex gap-1 items-end h-4">
                        <div className="w-1 bg-white animate-bounce" style={{animationDuration:'0.6s', animationDelay: '0ms'}}></div>
                        <div className="w-1 bg-white animate-bounce" style={{animationDuration:'0.6s', animationDelay: '200ms'}}></div>
                        <div className="w-1 bg-white animate-bounce" style={{animationDuration:'0.6s', animationDelay: '400ms'}}></div>
                      </div>
                    ) : (
                      <span className="text-2xl">🔊</span>
                    )}
                  </button>
                  
                  {/* Delete Button */}
                  <button 
                    onClick={() => requestDeleteRecord(record)}
                    className="w-12 h-12 rounded-full bg-red-50 text-red-300 flex items-center justify-center opacity-0 group-hover:opacity-100 active:bg-red-100 active:text-red-500 transition-all shadow-sm"
                    title="删除记录"
                  >
                    <span className="text-xl">✕</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Deletion Confirmation Modal */}
      {recordToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white w-full rounded-[3rem] p-8 shadow-2xl border-4 border-red-100 animate-in zoom-in-95 duration-300 space-y-6">
            <div className="text-center">
              <span className="text-6xl mb-4 block animate-bounce">🗑️</span>
              <h2 className="text-3xl font-black text-gray-800">确认要删掉吗？</h2>
              <div className="mt-4 p-4 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
                <p className="text-gray-500 font-bold">日期：{recordToDelete.date}</p>
                <p className="text-2xl font-black text-gray-800">{recordToDelete.type}: {recordToDelete.value}</p>
              </div>
            </div>
            
            <p className="text-gray-600 text-lg text-center leading-relaxed font-medium italic">
              “老人家，陈医生再跟您确认一下，这条记录删了就没了，确定要清理掉吗？”
            </p>

            <div className="grid grid-cols-2 gap-4">
              <button 
                onClick={() => setRecordToDelete(null)}
                className="bg-gray-100 text-gray-600 font-black py-5 rounded-3xl text-xl shadow-lg active:scale-95 transition-all"
              >
                点错了，不删
              </button>
              <button 
                onClick={confirmDeleteRecord}
                className="bg-red-500 text-white font-black py-5 rounded-3xl text-xl shadow-xl shadow-red-200 active:scale-95 transition-all border-b-8 border-red-700"
              >
                确认删掉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dr. Chen's Tip */}
      <div className="bg-indigo-600 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden group">
        <div className="absolute -top-4 -right-4 p-4 opacity-10 text-9xl">💡</div>
        <h4 className="font-black text-xl mb-3 relative z-10 flex items-center gap-2">
          <span>👨‍⚕️</span> 陈医生的叮嘱
        </h4>
        <p className="text-indigo-50 text-lg leading-relaxed relative z-10 font-medium italic">
          “老李，记不住吃药时间没关系，陈医生帮您记着呢。到点了手机会震动提醒您，可不能马虎哦。”
        </p>
      </div>
    </div>
  );
};

export default HealthRecords;
