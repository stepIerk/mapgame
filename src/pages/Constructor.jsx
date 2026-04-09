import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stage, Layer, Image as KonvaImage, Line, Circle, Group, Text } from 'react-konva';
import useImage from 'use-image';
import { db } from '../db';
import './Constructor.css';

export default function Constructor() {
  const navigate = useNavigate();
  const stageRef = useRef(null);
  const [game, setGame] = useState(null);
  const [mapImg] = useImage(game?.mapImage);
  
  const [drawingPoints, setDrawingPoints] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [formState, setFormState] = useState({});
  const [hoveredRegion, setHoveredRegion] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  
  const [showFactionsModal, setShowFactionsModal] = useState(false);
  const [factions, setFactions] = useState([]);
  const [editingFaction, setEditingFaction] = useState(null);
  const [newFaction, setNewFaction] = useState({ name: '', color: '#3498db' });

  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });

  useEffect(() => {
    db.game.get(1).then(data => {
      if (!data) navigate('/');
      else {
        setGame(data);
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

  const getFactionColor = (factionName) => {
    const faction = factions.find(f => f.name === factionName);
    if (!faction) return { fill: 'rgba(158, 158, 158, 0.25)', stroke: '#9e9e9e' };
    
    const hex = faction.color.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    
    return {
      fill: `rgba(${r}, ${g}, ${b}, 0.25)`,
      stroke: faction.color
    };
  };

  const handleStageClick = (e) => {
    if (e.target.getStage().isDragging() || e.target !== e.target.getStage()) return;
    if (!mapImg) return;
    
    const stage = e.target.getStage();
    const pointerPos = stage.getPointerPosition();
    
    const stageOffset = { x: stage.x(), y: stage.y() };
    const stageScale = stage.scaleX();

    const worldPoint = {
      x: (pointerPos.x - stageOffset.x) / stageScale,
      y: (pointerPos.y - stageOffset.y) / stageScale
    };

    if (
      worldPoint.x < 0 ||
      worldPoint.y < 0 ||
      worldPoint.x > mapImg.width ||
      worldPoint.y > mapImg.height
    ) {
      return;
    }

    setDrawingPoints([...drawingPoints, worldPoint.x, worldPoint.y]);
    setSelectedRegionId(null);
  };

  const finishDrawing = async () => {
    if (drawingPoints.length < 6) return; 
    
    const newRegionId = Date.now().toString();
    const newRegion = {
      id: newRegionId,
      points: drawingPoints,
    };

    const newGameData = { ...game, regions: [...game.regions, newRegion] };
    
    const defaultFaction = factions.length > 0 ? factions[0].name : 'Нейтралы';
    
    newGameData.history[0][newRegionId] = {
      name: `Область ${newGameData.regions.length}`,
      description: '',
      population: 100,
      money: 1000,
      faction: defaultFaction
    };

    await db.game.put(newGameData);
    setGame(newGameData);
    setDrawingPoints([]);
  };

  const handleRegionClick = (id) => {
    setSelectedRegionId(id);
    setFormState(game.history[0][id]);
  };

  const cancelDrawing = () => {
    setDrawingPoints([]);
  };

  const deleteSelectedRegion = async () => {
    if (!selectedRegionId) return;
    if (!window.confirm('Удалить выбранную область?')) return;

    const newGame = {
      ...game,
      regions: game.regions.filter(region => region.id !== selectedRegionId),
      history: game.history.map(turnState => {
        const { [selectedRegionId]: _removedRegion, ...rest } = turnState || {};
        return rest;
      }),
    };

    await db.game.put(newGame);
    setGame(newGame);
    setSelectedRegionId(null);
    setFormState({});
  };

  const saveRegionState = async () => {
    const newGame = { ...game };
    newGame.history[0][selectedRegionId] = formState;
    await db.game.put(newGame);
    setGame(newGame);
    
    const notification = document.createElement('div');
    notification.className = 'save-notification';
    notification.textContent = '✓ Сохранено!';
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 2000);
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
    setTooltipPos({ x: pointerPos.x + 10, y: pointerPos.y - 10 });
    setHoveredRegion(regionId);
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

  return (
    <div className="constructor-container">
      <div className="constructor-header">
        <button onClick={() => navigate('/')}>← На главную</button>
        <button onClick={() => navigate('/game')}>В Игру →</button>
        <button className="manage-factions-btn" onClick={() => setShowFactionsModal(true)}>
          🎨 Управление фракциями
        </button>
        <div className="header-title">
          <strong>Редактор Карты — Ход 0</strong>
          {drawingPoints.length > 0 && (
            <span className="drawing-info">
              Точек: {drawingPoints.length / 2}
            </span>
          )}
        </div>
        {drawingPoints.length > 0 && (
          <>
            <button className="cancel-drawing-btn" onClick={cancelDrawing}>
              ✕ Отменить
            </button>
            <button className="finish-drawing-btn" onClick={finishDrawing}>
              ✓ Завершить область
            </button>
          </>
        )}
      </div>

      <div className="constructor-main">
        <div className={`constructor-canvas-wrapper ${drawingPoints.length > 0 ? 'drawing-mode' : ''}`}>
          <Stage
            width={window.innerWidth - (selectedRegionId ? 340 : 0)}
            height={window.innerHeight - 60}
            ref={stageRef}
            draggable={drawingPoints.length === 0}
            onWheel={handleWheel}
            onClick={handleStageClick}
            scaleX={scale}
            scaleY={scale}
            x={position.x}
            y={position.y}
          >
            <Layer>
              {mapImg && <KonvaImage image={mapImg} listening={false} />}
            </Layer>

            <Layer>
              {game.regions.map(r => {
                const state = game.history[0][r.id];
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
                      shadowBlur={10}
                      shadowOpacity={0.5}
                      onMouseEnter={(e) => {
                        if (drawingPoints.length > 0) return;
                        const container = e.target.getStage().container();
                        container.style.cursor = 'pointer';
                        handleMouseMove(e, r.id);
                      }}
                      onMouseMove={(e) => handleMouseMove(e, r.id)}
                      onMouseLeave={() => {
                        if (drawingPoints.length > 0) return;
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
                        text={`${state.name}\nФракция: ${state.faction}`}
                        fontSize={14 / scale}
                        fontFamily="Segoe UI"
                        fill="#fff"
                        backgroundColor="rgba(0,0,0,0.8)"
                        padding={8}
                        cornerRadius={6}
                        listening={false}
                      />
                    )}
                  </Group>
                );
              })}

              {drawingPoints.length > 0 && (
                <>
                  <Line 
                    points={drawingPoints} 
                    stroke="#ff6b6b" 
                    strokeWidth={3 / scale}
                    lineCap="round"
                    lineJoin="round"
                  />
                  {Array.from({ length: drawingPoints.length / 2 }).map((_, i) => (
                    <Circle
                      key={i}
                      x={drawingPoints[i * 2]}
                      y={drawingPoints[i * 2 + 1]}
                      radius={6 / scale}
                      fill="#ff6b6b"
                      stroke="#fff"
                      strokeWidth={2 / scale}
                    />
                  ))}
                </>
              )}
            </Layer>
          </Stage>
        </div>

        {selectedRegionId && (
          <div className="constructor-sidebar" style={{ animation: 'slideIn 0.3s ease' }}>
            <div className="sidebar-content">
              <div className="sidebar-header">
                <h3>Редактирование области</h3>
                <div className="region-id">ID: {selectedRegionId}</div>
              </div>
              
              <div className="edit-form">
                <div className="form-group">
                  <label>Название</label>
                  <input 
                    placeholder="Введите название" 
                    value={formState.name || ''} 
                    onChange={e => setFormState({...formState, name: e.target.value})} 
                  />
                </div>
                
                <div className="form-group">
                  <label>Описание</label>
                  <textarea 
                    placeholder="Опишите область..." 
                    value={formState.description || ''} 
                    onChange={e => setFormState({...formState, description: e.target.value})} 
                  />
                </div>
                
                <div className="form-group">
                  <label>Популяция</label>
                  <input 
                    type="number" 
                    value={formState.population || 0} 
                    onChange={e => setFormState({...formState, population: Number(e.target.value)})} 
                  />
                </div>
                
                <div className="form-group">
                  <label>Ресурсы</label>
                  <input 
                    type="number" 
                    value={formState.money || 0} 
                    onChange={e => setFormState({...formState, money: Number(e.target.value)})} 
                  />
                </div>
                
                <div className="form-group">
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
                
                <div className="form-actions">
                  <button className="save-btn" onClick={saveRegionState}>
                    ✓ Сохранить
                  </button>
                  <button className="delete-btn" onClick={deleteSelectedRegion}>
                    🗑 Удалить
                  </button>
                </div>
              </div>
            </div>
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