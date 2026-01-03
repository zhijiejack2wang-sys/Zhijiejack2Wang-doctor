
import React from 'react';
import { AppTab } from '../types';

interface NavigationProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
}

const Navigation: React.FC<NavigationProps> = ({ activeTab, setActiveTab }) => {
  return (
    <nav className="absolute bottom-4 left-4 right-4 bg-white border border-gray-100 shadow-2xl rounded-2xl flex justify-around p-2 z-20">
      <button
        onClick={() => setActiveTab(AppTab.CONSULT)}
        className={`flex flex-col items-center p-2 rounded-xl transition-all ${activeTab === AppTab.CONSULT ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
      >
        <span className="text-2xl">🎙️</span>
        <span className="text-xs font-bold mt-1">语音对话</span>
      </button>
      <button
        onClick={() => setActiveTab(AppTab.REPORT)}
        className={`flex flex-col items-center p-2 rounded-xl transition-all ${activeTab === AppTab.REPORT ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
      >
        <span className="text-2xl">📷</span>
        <span className="text-xs font-bold mt-1">报告解读</span>
      </button>
      <button
        onClick={() => setActiveTab(AppTab.PROFILE)}
        className={`flex flex-col items-center p-2 rounded-xl transition-all ${activeTab === AppTab.PROFILE ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
      >
        <span className="text-2xl">📋</span>
        <span className="text-xs font-bold mt-1">健康档案</span>
      </button>
    </nav>
  );
};

export default Navigation;
