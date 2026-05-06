import React, { useState } from 'react';
import { Tooltip, Progress, Tag, Modal, Select, Button, Space, Typography } from 'antd';
import { useStore } from '../store/useStore';

const { Text } = Typography;

// SVG-based line-drawn cats at different stages
const CatSVGs: Record<string, (color: string) => React.ReactNode> = {
  baby: (color: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      {/* Body */}
      <ellipse cx="50" cy="65" rx="25" ry="20" fill="none" stroke={color} strokeWidth="2" />
      {/* Head */}
      <circle cx="50" cy="38" r="18" fill="none" stroke={color} strokeWidth="2" />
      {/* Ears */}
      <polygon points="36,28 32,14 42,22" fill="none" stroke={color} strokeWidth="2" />
      <polygon points="64,28 68,14 58,22" fill="none" stroke={color} strokeWidth="2" />
      {/* Eyes */}
      <circle cx="43" cy="36" r="2" fill={color} />
      <circle cx="57" cy="36" r="2" fill={color} />
      {/* Nose */}
      <polygon points="48,41 52,41 50,43" fill={color} />
      {/* Mouth */}
      <path d="M44,45 Q50,50 56,45" fill="none" stroke={color} strokeWidth="1.5" />
      {/* Whiskers */}
      <line x1="28" y1="38" x2="40" y2="40" stroke={color} strokeWidth="1" />
      <line x1="28" y1="44" x2="40" y2="43" stroke={color} strokeWidth="1" />
      <line x1="72" y1="38" x2="60" y2="40" stroke={color} strokeWidth="1" />
      <line x1="72" y1="44" x2="60" y2="43" stroke={color} strokeWidth="1" />
      {/* Tail */}
      <path d="M75,70 Q88,60 82,48" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      {/* Paws */}
      <ellipse cx="38" cy="82" rx="6" ry="3" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="62" cy="82" rx="6" ry="3" fill="none" stroke={color} strokeWidth="1.5" />
      {/* Baby label */}
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>小奶猫</text>
    </svg>
  ),
  child: (color: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <ellipse cx="50" cy="62" rx="28" ry="22" fill="none" stroke={color} strokeWidth="2" />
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
      <path d="M78,66 Q92,54 86,40" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="36" cy="82" rx="7" ry="3.5" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="64" cy="82" rx="7" ry="3.5" fill="none" stroke={color} strokeWidth="1.5" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>幼猫</text>
    </svg>
  ),
  teen: (color: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <ellipse cx="50" cy="60" rx="30" ry="24" fill="none" stroke={color} strokeWidth="2" />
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
      <path d="M80,62 Q96,48 88,32" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="34" cy="82" rx="8" ry="4" fill="none" stroke={color} strokeWidth="1.5" />
      <ellipse cx="66" cy="82" rx="8" ry="4" fill="none" stroke={color} strokeWidth="1.5" />
      <text x="50" y="94" textAnchor="middle" fontSize="6" fill={color}>成猫</text>
    </svg>
  ),
  adult: (color: string) => (
    <svg viewBox="0 0 100 100" className="cat-svg">
      <ellipse cx="50" cy="58" rx="32" ry="26" fill="none" stroke={color} strokeWidth="2.5" />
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
      <path d="M82,60 Q100,44 90,26" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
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

  return (
    <>
      <div className="cat-widget" onClick={() => setModalOpen(true)}>
        <Tooltip title={`Lv.${level} ${stageName[stage]} | XP: ${totalXP}`}>
          <div>
            {CatSVGs[stage](color)}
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
          <div style={{ width: 120, margin: '0 auto' }}>
            {CatSVGs[stage](color)}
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
          <Space>
            {unlockedSkins.map((skin) => {
              const skinName: Record<string, string> = { default: '默认黑', red: '小红', gold: '土豪金', rainbow: '彩虹' };
              return (
                <Tag
                  key={skin}
                  color={activeSkin === skin ? 'blue' : 'default'}
                  style={{ cursor: 'pointer', padding: '2px 8px' }}
                  onClick={() => setActiveSkin(skin)}
                >
                  {skinName[skin] || skin}
                </Tag>
              );
            })}
          </Space>
        </div>

        <div style={{ fontSize: 12, color: '#999' }}>
          <p>• 学习新词条 +10 XP</p>
          <p>• 答对测验 +15 XP</p>
          <p>• 答错测验 +5 XP</p>
          <p>• 50 XP 解锁小红皮肤</p>
          <p>• 150 XP 解锁土豪金皮肤</p>
          <p>• 300 XP 解锁彩虹皮肤</p>
        </div>
      </Modal>
    </>
  );
}
