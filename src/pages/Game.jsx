import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import React from 'react';
import { Stage, Layer, Image as KonvaImage, Line, Text, Group } from 'react-konva';
import useImage from 'use-image';
import { db } from '../db';
import './Game.css';

export default function Game() {
  const navigate = useNavigate();
  const stageRef = useRef(null);
  const [game, setGame] = useState(null);
  const [mapImg] = useImage(game?.mapImage);
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [formState, setFormState] = useState({});
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [imageSize, setImageSize] = useState({ width: 1200, height: 800 });
  
  
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  
  
  const [showFactionsModal, setShowFactionsModal] = useState(false);
  const [factions, setFactions] = useState([]);
  const [editingFaction, setEditingFaction] = useState(null);
  const [newFaction, setNewFaction] = useState({ name: '', color: '#3498db' });

  useEffect(() => {
    db.game.get(1).then(data => {
      if (!data) navigate('/');
      else {
        setGame(data);
        const img = new Image();
        img.src = data.mapImage;
        img.onload = () => {
          setImageSize({ width: img.width, height: img.height });
        };
        
        
        if (!data.factions) {
          const defaultFactions = [
            { id: '1', name: 'Нейтралы', color: '#9e9e9e' },
            { id: '2', name: 'Игрок', color: '#2196f3' },
            { id: '3', name: 'Враги', color: '#f44336' },
            { id: '4', name: 'Союзники', color: '#4caf50' }
          ];
          setFactions(defaultFactions);
        } else {
          setFactions(data.factions);
        }
      }
    });
  }, [navigate]);

  useEffect(() => {
    if (selectedRegionId && formState) {
      const timeoutId = setTimeout(() => {
        saveStateForCurrentTurn(true);
      }, 1000);
      return () => clearTimeout(timeoutId);
    }
  }, [formState]);

  const getFactionColor = (factionName) => {
    const faction = factions.find(f => f.name === factionName);
    if (!faction) return { fill: 'rgba(158, 158, 158, 0.2)', stroke: '#9e9e9e' };
    
    const hex = faction.color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    
    return {
      fill: `rgba(${r}, ${g}, ${b}, 0.25)`,
      stroke: faction.color
    };
  };

  const handleRegionClick = (id) => {
    setSelectedRegionId(id);
    setFormState(game.history[game.currentTurn][id]);
  };

  const saveStateForCurrentTurn = async (silent = false) => {
    const newGame = { ...game };
    newGame.history[newGame.currentTurn][selectedRegionId] = formState;
    await db.game.put(newGame);
    setGame(newGame);
    
    if (!silent) {
      const notification = document.createElement('div');
      notification.className = 'save-notification';
      notification.textContent = '✓ Сохранено!';
      document.body.appendChild(notification);
      setTimeout(() => notification.remove(), 2000);
    }
  };

  const nextTurn = async () => {
    const newGame = { ...game };
    const nextTurnIndex = newGame.currentTurn + 1;
    
    if (nextTurnIndex >= newGame.history.length) {
      const stateCopy = JSON.parse(JSON.stringify(newGame.history[newGame.currentTurn]));
      newGame.history.push(stateCopy);
    }
    
    newGame.currentTurn = nextTurnIndex;
    await db.game.put(newGame);
    setGame(newGame);
    setSelectedRegionId(null);
    setFormState({});
  };

  const prevTurn = async () => {
    if (game.currentTurn === 0) return;
    const newGame = { ...game, currentTurn: game.currentTurn - 1 };
    await db.game.put(newGame);
    setGame(newGame);
    setSelectedRegionId(null);
    setFormState({});
  };

  const handleWheel = (e) => {
    e.evt.preventDefault();
    const scaleBy = 1.1;
    const stage = stageRef.current;
    const oldScale = stage.scaleX();

    const pointerPos = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointerPos.x - stage.x()) / oldScale,
      y: (pointerPos.y - stage.y()) / oldScale
    };

    let newScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    newScale = Math.max(0.1, Math.min(newScale, 5));

    setScale(newScale);
    setPosition({
      x: pointerPos.x - mousePointTo.x * newScale,
      y: pointerPos.y - mousePointTo.y * newScale
    });
  };

  const handleMouseMove = (e, regionId) => {
    const stage = e.target.getStage();
    const pointerPos = stage.getPointerPosition();
    setTooltipPos({ x: pointerPos.x + 15, y: pointerPos.y - 15 });
    setHoveredRegion(regionId);
  };

  const calculateStats = () => {
    if (!game) return { totalPopulation: 0, totalMoney: 0, regionCount: 0 };
    
    const currentStates = game.history[game.currentTurn];
    let totalPopulation = 0;
    let totalMoney = 0;
    
    Object.values(currentStates).forEach(state => {
      totalPopulation += state.population || 0;
      totalMoney += state.money || 0;
    });
    
    return {
      totalPopulation,
      totalMoney,
      regionCount: Object.keys(currentStates).length
    };
  };

  
  const saveFactions = async (updatedFactions) => {
    setFactions(updatedFactions);
    const newGame = { ...game, factions: updatedFactions };
    await db.game.put(newGame);
    setGame(newGame);
  };

  const addFaction = () => {
    if (!newFaction.name.trim()) return;
    
    const faction = {
      id: Date.now().toString(),
      name: newFaction.name.trim(),
      color: newFaction.color
    };
    
    const updatedFactions = [...factions, faction];
    saveFactions(updatedFactions);
    setNewFaction({ name: '', color: '#3498db' });
  };

  const updateFaction = (id, updatedData) => {
    const updatedFactions = factions.map(f => 
      f.id === id ? { ...f, ...updatedData } : f
    );
    saveFactions(updatedFactions);
    setEditingFaction(null);
  };

  const deleteFaction = (id) => {
    if (factions.length <= 1) {
      alert('Должна быть хотя бы одна фракция');
      return;
    }
    const updatedFactions = factions.filter(f => f.id !== id);
    saveFactions(updatedFactions);
  };

  if (!game) return <div className="loading-screen">Загрузка...</div>;

  const currentStates = game.history[game.currentTurn];
  const stats = calculateStats();

  return (
    <div className="game-container">
      <div className="game-sidebar">
        <div className="game-sidebar-header">
          <button className="back-btn" onClick={() => navigate('/constructor')}>
            ← В Конструктор
          </button>
          
          <button className="manage-factions-btn-game" onClick={() => setShowFactionsModal(true)}>
            🎨 Управление фракциями
          </button>
          
          <div className="turn-control">
            <h2>Ход {game.currentTurn}</h2>
            <div className="turn-buttons">
              <button 
                className="turn-btn" 
                onClick={prevTurn} 
                disabled={game.currentTurn === 0}
              >
                ← Пред
              </button>
              <button className="turn-btn" onClick={nextTurn}>
                След →
              </button>
            </div>
          </div>
        </div>

        <div className="turn-info">
          <div className="turn-stats">
            <div className="stat-item">
              <span className="stat-label">Областей</span>
              <span className="stat-value">{stats.regionCount}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Население</span>
              <span className="stat-value">{stats.totalPopulation.toLocaleString()}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Ресурсы</span>
              <span className="stat-value">{stats.totalMoney.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {selectedRegionId && currentStates[selectedRegionId] && (
          <div className="region-control-panel">
            <h3>{currentStates[selectedRegionId].name}</h3>
            
            <div className="game-form-group">
              <label>Название</label>
              <input 
                value={formState.name || ''} 
                onChange={e => setFormState({...formState, name: e.target.value})} 
              />
            </div>
            
            <div className="game-form-group">
              <label>Описание</label>
              <textarea 
                value={formState.description || ''} 
                onChange={e => setFormState({...formState, description: e.target.value})} 
              />
            </div>
            
            <div className="game-form-group">
              <label>Популяция</label>
              <input 
                type="number" 
                value={formState.population || 0} 
                onChange={e => setFormState({...formState, population: Number(e.target.value)})} 
              />
            </div>
            
            <div className="game-form-group">
              <label>Ресурсы</label>
              <input 
                type="number" 
                value={formState.money || 0} 
                onChange={e => setFormState({...formState, money: Number(e.target.value)})} 
              />
            </div>
            
            <div className="game-form-group">
              <label>Фракция</label>
              <select 
                className="faction-select"
                value={formState.faction || factions[0]?.name || 'Нейтралы'} 
                onChange={e => setFormState({...formState, faction: e.target.value})}
              >
                {factions.map(faction => (
                  <option key={faction.id} value={faction.name}>
                    {faction.name}
                  </option>
                ))}
              </select>
            </div>
            
            <button className="save-turn-btn" onClick={() => saveStateForCurrentTurn(false)}>
              Сохранить изменения
            </button>
          </div>
        )}
      </div>

      <div className="game-canvas-wrapper">
        <Stage 
          width={window.innerWidth - 320} 
          height={window.innerHeight}
          ref={stageRef}
          draggable={true}
          onWheel={handleWheel}
          scaleX={scale}
          scaleY={scale}
          x={position.x}
          y={position.y}
        >
          <Layer>
            {mapImg && (
              <KonvaImage 
                image={mapImg} 
                width={imageSize.width}
                height={imageSize.height}
              />
            )}
            
            {game.regions.map(r => {
              const state = currentStates[r.id];
              const colors = getFactionColor(state?.faction);
              const isSelected = selectedRegionId === r.id;
              
              return (
                <Group key={r.id}>
                  <Line
                    points={r.points}
                    closed
                    fill={isSelected ? 'rgba(102, 126, 234, 0.4)' : colors.fill}
                    stroke={isSelected ? '#667eea' : colors.stroke}
                    strokeWidth={isSelected ? 3 / scale : 2 / scale}
                    shadowColor={isSelected ? '#667eea' : 'transparent'}
                    shadowBlur={15}
                    shadowOpacity={0.5}
                    onMouseEnter={(e) => {
                      const container = e.target.getStage().container();
                      container.style.cursor = 'pointer';
                      handleMouseMove(e, r.id);
                    }}
                    onMouseMove={(e) => handleMouseMove(e, r.id)}
                    onMouseLeave={() => {
                      const container = stageRef.current.container();
                      container.style.cursor = 'grab';
                      setHoveredRegion(null);
                    }}
                    onClick={() => handleRegionClick(r.id)}
                  />
                  
                  {hoveredRegion === r.id && state && (
                    <Text
                      x={tooltipPos.x}
                      y={tooltipPos.y}
                      text={`${state.name}\nФракция: ${state.faction || 'Нейтралы'}\nНаселение: ${state.population?.toLocaleString() || 0}`}
                      fontSize={13 / scale}
                      fontFamily="Segoe UI"
                      fill="#fff"
                      backgroundColor="rgba(0,0,0,0.85)"
                      padding={10}
                      cornerRadius={8}
                      listening={false}
                    />
                  )}
                  
                  {!hoveredRegion && state && r.points.length > 0 && (
                    <Text
                      x={r.points[0] + 5}
                      y={r.points[1] - 20}
                      text={state.name}
                      fontSize={14 / scale}
                      fontFamily="Segoe UI"
                      fill="#fff"
                      shadowColor="black"
                      shadowBlur={5}
                      shadowOpacity={0.8}
                      listening={false}
                    />
                  )}
                </Group>
              );
            })}
          </Layer>
        </Stage>
        
        <div className="zoom-info">
          Масштаб: {Math.round(scale * 100)}%
        </div>
        
        {!selectedRegionId && (
          <div className="game-hint">
            Нажмите на область, чтобы управлять ей • 
            Используйте колесико мыши для масштабирования • 
            Перетаскивайте карту для перемещения
          </div>
        )}
      </div>

      {showFactionsModal && (
        <div className="modal-overlay" onClick={() => setShowFactionsModal(false)}>
          <div className="factions-modal" onClick={e => e.stopPropagation()}>
            <h2>
              <span>🎨</span> Управление фракциями
            </h2>
            
            <div className="factions-list">
              {factions.map(faction => (
                <div key={faction.id} className="faction-item">
                  {editingFaction === faction.id ? (
                    <div className="form-row" style={{ width: '100%' }}>
                      <input
                        type="text"
                        defaultValue={faction.name}
                        onChange={e => faction.name = e.target.value}
                        autoFocus
                      />
                      <input
                        type="color"
                        defaultValue={faction.color}
                        onChange={e => faction.color = e.target.value}
                      />
                      <button 
                        className="edit-faction-btn"
                        onClick={() => updateFaction(faction.id, faction)}
                      >
                        ✓
                      </button>
                      <button 
                        className="delete-faction-btn"
                        onClick={() => setEditingFaction(null)}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="faction-info">
                        <div 
                          className="faction-color-preview" 
                          style={{ backgroundColor: faction.color }}
                        />
                        <span className="faction-name">{faction.name}</span>
                      </div>
                      <div className="faction-actions">
                        <button 
                          className="edit-faction-btn"
                          onClick={() => setEditingFaction(faction.id)}
                        >
                          ✏️
                        </button>
                        <button 
                          className="delete-faction-btn"
                          onClick={() => deleteFaction(faction.id)}
                        >
                          🗑
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="add-faction-form">
              <h3>Добавить новую фракцию</h3>
              <div className="form-row">
                <input
                  type="text"
                  placeholder="Название фракции"
                  value={newFaction.name}
                  onChange={e => setNewFaction({ ...newFaction, name: e.target.value })}
                />
                <input
                  type="color"
                  value={newFaction.color}
                  onChange={e => setNewFaction({ ...newFaction, color: e.target.value })}
                />
              </div>
              <button className="add-faction-btn" onClick={addFaction}>
                + Добавить фракцию
              </button>
            </div>

            <button className="close-modal-btn" onClick={() => setShowFactionsModal(false)}>
              Закрыть
            </button>
          </div>
        </div>
      )}
    </div>
  );
}