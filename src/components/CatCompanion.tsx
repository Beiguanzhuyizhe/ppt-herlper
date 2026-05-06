import React, { useState } from 'react';
import { Tooltip, Progress, Tag, Modal, Select, Button, Space, Typography } from 'antd';
import { useStore } from '../store/useStore';

const { Text } = Typography;

// Pattern overlay components
function CalicoPatches({ color }: { color: string }) {
  return (
    <g className="cat-pattern">
      <ellipse cx="42" cy="55" rx="8" ry="6" fill={color} opacity="0.3" />
      <ellipse cx="60" cy="65" rx="10" ry="7" fill={color} opacity="0.25" />
      <ellipse cx="38" cy="72" rx="6" ry="5" fill={color} opacity="0.2" />
      <circle cx="55" cy="30" r="5" fill={color} opacity="0.25" />
      <circle cx="64" cy="40" r="4" fill={color} opacity="0.2" />
    </g>
  );
}

function TabbyStripes({ color }: { color: string }) {
  const stripeColor = color;
  return (
    <g className="cat-pattern">
      {/* Forehead stripes */}
      <line x1="43" y1="16" x2="43" y2="24" stroke={stripeColor} strokeWidth="1.5" opacity="0.3" />
      <line x1="50" y1="14" x2="50" y2="22" stroke={stripeColor} strokeWidth="1.5" opacity="0.3" />
      <line x1="57" y1="16" x2="57" y2="24" stroke={stripeColor} strokeWidth="1.5" opacity="0.3" />
      {/* Body stripes */}
      <line x1="32" y1="50" x2="40" y2="50" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="30" y1="56" x2="42" y2="56" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="31" y1="62" x2="44" y2="62" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="34" y1="68" x2="46" y2="68" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="58" y1="50" x2="68" y2="50" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="58" y1="56" x2="70" y2="56" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="56" y1="62" x2="69" y2="62" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      <line x1="54" y1="68" x2="66" y2="68" stroke={stripeColor} strokeWidth="1.5" opacity="0.2" />
      {/* Tail stripes */}
      <line x1="78" y1="62" x2="78" y2="70" stroke={stripeColor} strokeWidth="1.5" opacity="0.25" />
      <line x1="82" y1="58" x2="82" y2="66" stroke={stripeColor} strokeWidth="1.5" opacity="0.25" />
    </g>
  );
}

// SVG-based line-drawn cats at different stages
const CatSVGs: Record<string, (color: string, activeSkin: string) => React.ReactNode> = {
  baby: (color: string, activeSkin: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <style>{`
        @keyframes cat-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.03); } }
        @keyframes cat-tail { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
        .cat-body { animation: cat-breathe 3s ease-in-out infinite; transform-origin: 50% 70%; }
        .cat-tail { animation: cat-tail 4s ease-in-out infinite; transform-origin: 75px 70px; }
      `}</style>
      <g className="cat-body">
        <ellipse cx="50" cy="65" rx="25" ry="20" fill="none" stroke={color} strokeWidth="2" />
        {activeSkin === 'calico' && <CalicoPatches color="#e8a040" />}
        {activeSkin === 'tabby' && <TabbyStripes color={color} />}
      </g>
      <circle cx="50" cy="38" r="18" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="36,28 32,14 42,22" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="64,28 68,14 58,22" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="43" cy="36" r="2" fill={color} />
      <circle cx="57" cy="36" r="2" fill={color} />
      <polygon points="48,41 52,41 50,43" fill={color} />
      <path d="M44,45 Q50,50 56,45" fill="none" stroke={color} strokeWidth="1.5" />
      <line x1="28" y1="38" x2="40" y2="40" stroke={color} strokeWidth="1" />
      <line x1="28" y1="44" x2="40" y2="43" stroke={color} strokeWidth="1" />
      <line x1="72" y1="38" x2="60" y2="40" stroke={color} strokeWidth="1" />
      <line x1="72" y1="44" x2="60" y2="43" stroke={color} strokeWidth="1" />
      <g className="cat-tail">
        <path d="M75,70 Q88,60 82,48" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </g>
      <ellipse cx="38" cy="82" rx="6" ry="3" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="62" cy="82" rx="6" ry="3" fill="none" stroke={color} strokeWidth="1.5" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>小奶猫</text>
    </svg>
  ),
  child: (color: string, activeSkin: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <style>{`
        @keyframes cat-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.03); } }
        @keyframes cat-tail { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
        .cat-body { animation: cat-breathe 3s ease-in-out infinite; transform-origin: 50% 65%; }
        .cat-tail { animation: cat-tail 4s ease-in-out infinite; transform-origin: 78px 68px; }
      `}</style>
      <g className="cat-body">
        <ellipse cx="50" cy="62" rx="28" ry="22" fill="none" stroke={color} strokeWidth="2" />
        {activeSkin === 'calico' && <CalicoPatches color="#e8a040" />}
        {activeSkin === 'tabby' && <TabbyStripes color={color} />}
      </g>
      <circle cx="50" cy="34" r="20" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="34,22 28,6 42,16" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="66,22 72,6 58,16" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="41" cy="32" r="2.5" fill={color} />
      <circle cx="59" cy="32" r="2.5" fill={color} />
      <polygon points="48,37 52,37 50,39" fill={color} />
      <path d="M42,42 Q50,48 58,42" fill="none" stroke={color} strokeWidth="1.5" />
      <line x1="24" y1="34" x2="38" y2="36" stroke={color} strokeWidth="1" />
      <line x1="24" y1="40" x2="38" y2="39" stroke={color} strokeWidth="1" />
      <line x1="76" y1="34" x2="62" y2="36" stroke={color} strokeWidth="1" />
      <line x1="76" y1="40" x2="62" y2="39" stroke={color} strokeWidth="1" />
      <g className="cat-tail">
        <path d="M78,66 Q92,54 86,40" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </g>
      <ellipse cx="36" cy="82" rx="7" ry="3.5" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="64" cy="82" rx="7" ry="3.5" fill="none" stroke={color} strokeWidth="1.5" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>幼猫</text>
    </svg>
  ),
  teen: (color: string, activeSkin: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <style>{`
        @keyframes cat-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.03); } }
        @keyframes cat-tail { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
        .cat-body { animation: cat-breathe 3s ease-in-out infinite; transform-origin: 50% 62%; }
        .cat-tail { animation: cat-tail 4s ease-in-out infinite; transform-origin: 80px 64px; }
      `}</style>
      <g className="cat-body">
        <ellipse cx="50" cy="60" rx="30" ry="24" fill="none" stroke={color} strokeWidth="2" />
        {activeSkin === 'calico' && <CalicoPatches color="#e8a040" />}
        {activeSkin === 'tabby' && <TabbyStripes color={color} />}
      </g>
      <circle cx="50" cy="30" r="22" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="32,16 24,-2 42,8" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="68,16 76,-2 58,8" fill="none" stroke={color} strokeWidth="2" />
      <circle cx="40" cy="28" r="3" fill={color} />
      <circle cx="60" cy="28" r="3" fill={color} />
      <polygon points="47,34 53,34 50,36" fill={color} />
      <path d="M40,40 Q50,47 60,40" fill="none" stroke={color} strokeWidth="1.5" />
      <line x1="20" y1="30" x2="36" y2="32" stroke={color} strokeWidth="1" />
      <line x1="20" y1="36" x2="36" y2="35" stroke={color} strokeWidth="1" />
      <line x1="80" y1="30" x2="64" y2="32" stroke={color} strokeWidth="1" />
      <line x1="80" y1="36" x2="64" y2="35" stroke={color} strokeWidth="1" />
      <g className="cat-tail">
        <path d="M80,62 Q96,48 88,32" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      </g>
      <ellipse cx="34" cy="82" rx="8" ry="4" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="66" cy="82" rx="8" ry="4" fill="none" stroke={color} strokeWidth="1.5" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>成猫</text>
    </svg>
  ),
  adult: (color: string, activeSkin: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <style>{`
        @keyframes cat-breathe { 0%,100% { transform: scaleY(1); } 50% { transform: scaleY(1.03); } }
        @keyframes cat-tail { 0%,100% { transform: rotate(-5deg); } 50% { transform: rotate(5deg); } }
        .cat-body { animation: cat-breathe 3s ease-in-out infinite; transform-origin: 50% 60%; }
        .cat-tail { animation: cat-tail 4s ease-in-out infinite; transform-origin: 82px 60px; }
      `}</style>
      <g className="cat-body">
        <ellipse cx="50" cy="58" rx="32" ry="26" fill="none" stroke={color} strokeWidth="2.5" />
        {activeSkin === 'calico' && <CalicoPatches color="#e8a040" />}
        {activeSkin === 'tabby' && <TabbyStripes color={color} />}
      </g>
      <circle cx="50" cy="26" r="24" fill="none" stroke={color} strokeWidth="2.5" />
      <polygon points="30,10 20,-6 42,4" fill="none" stroke={color} strokeWidth="2.5" />
      <polygon points="70,10 80,-6 58,4" fill="none" stroke={color} strokeWidth="2.5" />
      <circle cx="39" cy="23" r="3.5" fill={color} />
      <circle cx="61" cy="23" r="3.5" fill={color} />
      <polygon points="47,30 53,30 50,32" fill={color} />
      <path d="M38,36 Q50,44 62,36" fill="none" stroke={color} strokeWidth="1.5" />
      <line x1="16" y1="26" x2="34" y2="28" stroke={color} strokeWidth="1.2" />
      <line x1="16" y1="32" x2="34" y2="31" stroke={color} strokeWidth="1.2" />
      <line x1="84" y1="26" x2="66" y2="28" stroke={color} strokeWidth="1.2" />
      <line x1="84" y1="32" x2="66" y2="31" stroke={color} strokeWidth="1.2" />
      <g className="cat-tail">
        <path d="M82,60 Q100,44 90,26" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      </g>
      <ellipse cx="32" cy="82" rx="9" ry="4.5" fill="none" stroke={color} strokeWidth="2" />
      <ellipse cx="68" cy="82" rx="9" ry="4.5" fill="none" stroke={color} strokeWidth="2" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>大猫</text>
    </svg>
  ),
};

const SKIN_COLORS: Record<string, string> = {
  default: '#333333',
  red: '#cc4444',
  gold: '#c8a42e',
  rainbow: '#888888',
  calico: '#333333',
  tabby: '#555555',
};

export default function CatCompanion() {
  const totalXP = useStore((s) => s.totalXP);
  const activeSkin = useStore((s) => s.activeSkin);
  const unlockedSkins = useStore((s) => s.unlockedSkins);
  const setActiveSkin = useStore((s) => s.setActiveSkin);

  const getCatStage = (xp: number) => {
    if (xp < 30) return 'baby';
    if (xp < 90) return 'child';
    if (xp < 180) return 'teen';
    return 'adult';
  };

  const stage = getCatStage(totalXP);
  const level = Math.floor(totalXP / 30) + 1;
  const nextLevelXP = level * 30;
  const currentLevelXP = (level - 1) * 30;
  const progress = ((totalXP - currentLevelXP) / (nextLevelXP - currentLevelXP)) * 100;
  const color = SKIN_COLORS[activeSkin] || SKIN_COLORS.default;

  const [modalOpen, setModalOpen] = useState(false);

  const stageName: Record<string, string> = {
    baby: '小奶猫',
    child: '幼猫',
    teen: '成猫',
    adult: '大猫',
  };

  const skinName: Record<string, string> = {
    default: '默认黑', red: '小红', gold: '土豪金',
    rainbow: '彩虹', calico: '三花', tabby: '狸花',
  };

  return (
    <>
      <div className="cat-widget" onClick={() => setModalOpen(true)}>
        <Tooltip title={`Lv.${level} ${stageName[stage]} | XP: ${totalXP}`}>
          <div className={`cat-container skin-${activeSkin}`}>
            {CatSVGs[stage](color, activeSkin)}
          </div>
        </Tooltip>
      </div>

      <Modal
        title={`🎀 猫猫伴侣 - Lv.${level} ${stageName[stage]}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        footer={null}
        width={320}
      >
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <div style={{ width: 120, margin: '0 auto' }} className={`cat-container skin-${activeSkin}`}>
            {CatSVGs[stage](color, activeSkin)}
          </div>
        </div>

        <div style={{ marginBottom: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
            <span style={{ fontSize: 12 }}>升级进度</span>
            <span style={{ fontSize: 12, color: '#999' }}>{totalXP} / {nextLevelXP} XP</span>
          </div>
          <Progress percent={Math.round(progress)} size="small" />
        </div>

        <div style={{ marginBottom: 12 }}>
          <Text style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>皮肤</Text>
          <Space wrap>
            {unlockedSkins.map((skin) => (
              <Tag
                key={skin}
                color={activeSkin === skin ? 'blue' : 'default'}
                style={{ cursor: 'pointer', padding: '2px 8px' }}
                onClick={() => setActiveSkin(skin)}
              >
                {skinName[skin] || skin}
              </Tag>
            ))}
          </Space>
        </div>

        <div style={{ fontSize: 12, color: '#999' }}>
          <p>• 学习新词条 +10 XP</p>
          <p>• 答对测验 +15 XP</p>
          <p>• 答错测验 +5 XP</p>
          <p>• 50 XP 解锁小红</p>
          <p>• 150 XP 解锁土豪金</p>
          <p>• 300 XP 解锁彩虹</p>
          <p>• 500 XP 解锁三花</p>
          <p>• 800 XP 解锁狸花</p>
        </div>
      </Modal>
    </>
  );
}
