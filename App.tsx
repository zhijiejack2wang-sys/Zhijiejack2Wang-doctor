
import React, { useState, useEffect } from 'react';
import { AppTab } from './types';
import VoiceConsultation from './components/VoiceConsultation';
import ReportInterpreter from './components/ReportInterpreter';
import HealthRecords from './components/HealthRecords';
import Navigation from './components/Navigation';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.CONSULT);
  const [showGuide, setShowGuide] = useState(false);

  // Check if it's the first time user opens the app
  useEffect(() => {
    const hasSeenGuide = localStorage.getItem('endo_expert_guide_seen');
    if (!hasSeenGuide) {
      setShowGuide(true);
    }
  }, []);

  const closeGuide = () => {
    setShowGuide(false);
    localStorage.setItem('endo_expert_guide_seen', 'true');
  };

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-white shadow-2xl relative overflow-hidden">
      {/* Header */}
      <header className="bg-blue-600 text-white p-6 rounded-b-3xl shadow-lg z-10 flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="text-3xl">👨‍⚕️</span>
            内分泌健康顾问
          </h1>
          <p className="text-blue-100 text-sm mt-1">您身边的AI健康专家 · 全天候在线</p>
        </div>
        <button 
          onClick={() => setShowGuide(true)}
          className="bg-white/20 hover:bg-white/30 p-2 rounded-full backdrop-blur-sm transition-all"
          title="使用帮助"
        >
          <span className="text-xl">❓</span>
        </button>
      </header>

      {/* Content Area */}
      <main className="flex-1 overflow-y-auto pb-24 p-4 bg-gray-50">
        {activeTab === AppTab.CONSULT && <VoiceConsultation />}
        {activeTab === AppTab.REPORT && <ReportInterpreter />}
        {activeTab === AppTab.PROFILE && <HealthRecords />}
      </main>

      {/* Persistent Bottom Navigation */}
      <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* User Guide Modal */}
      {showGuide && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeGuide}></div>
          <div className="relative bg-white w-full max-h-[90%] overflow-y-auto rounded-[3rem] shadow-2xl p-8 animate-in zoom-in-95 duration-300">
            <div className="text-center mb-6">
              <span className="text-6xl mb-4 block">👋</span>
              <h2 className="text-3xl font-black text-gray-800">您好，老人家！</h2>
              <p className="text-gray-500 font-bold mt-2">我是您的AI健康助手，陈医生</p>
            </div>

            <div className="space-y-8">
              <section className="flex gap-4">
                <div className="bg-blue-100 w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-2xl">🎙️</div>
                <div>
                  <h4 className="font-black text-xl text-blue-600">直接跟我说话</h4>
                  <p className="text-gray-600 text-lg leading-relaxed">在“语音对话”页，点击那个蓝色的<b>大麦克风</b>，您就能直接跟我聊天，就像打电话一样简单。</p>
                </div>
              </section>

              <section className="flex gap-4">
                <div className="bg-green-100 w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-2xl">📷</div>
                <div>
                  <h4 className="font-black text-xl text-green-600">我帮您看化验单</h4>
                  <p className="text-gray-600 text-lg leading-relaxed">在“报告解读”里，拍一张您的体检报告。我会为您读出结果，不用费眼看小字。</p>
                </div>
              </section>

              <section className="flex gap-4">
                <div className="bg-orange-100 w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 text-2xl">✍️</div>
                <div>
                  <h4 className="font-black text-xl text-orange-600">语音记血糖</h4>
                  <p className="text-gray-600 text-lg leading-relaxed">在“健康档案”里点“智能语音记账”，直接说出您的血糖值，我帮您整齐记录下来。</p>
                </div>
              </section>
            </div>

            <div className="mt-10">
              <button 
                onClick={closeGuide}
                className="w-full bg-blue-600 text-white font-black py-5 rounded-3xl text-xl shadow-xl shadow-blue-200 active:scale-95 transition-all border-b-8 border-blue-800"
              >
                我知道了，开始使用
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
