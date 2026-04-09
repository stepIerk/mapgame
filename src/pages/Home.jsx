import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import './Home.css';

export default function Home() {
  const navigate = useNavigate();
  const activeGame = useLiveQuery(() => db.game.get(1));

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Image = event.target.result;
        await db.game.put({
          id: 1,
          mapImage: base64Image,
          regions: [],
          history: [{}],
          currentTurn: 0
        });
        navigate('/constructor');
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="home-container">
      <div className="home-content">
        <div className="home-title">
          <h1>🌍 Генератор Мира</h1>
          <p>Создайте свою карту и управляйте цивилизациями</p>
          <div className="test" style={{color: 'red', marginTop: "10px"}}>
            Важно!
            Проект чисто тестовый и носит хрен знает какой характер бла бла бла... так что могут быть баги. Придумай что можно добавить.
            Если надпись под мышью про локацие сьедет то перезагрузи страницу поможешь. Чтобы это испраить нужно понять в чем проблема, а мне лень это делать
        </div>
        </div>
        
        <div className="upload-section">
          <h3>Начать новую игру</h3>
          <div className="upload-area">
            <input 
              type="file" 
              accept="image/png, image/jpeg" 
              onChange={handleFileUpload} 
            />
            <div className="upload-icon">🗺️</div>
            <div className="upload-text">Загрузите изображение карты</div>
            <div className="upload-hint">PNG или JPEG, любого размера</div>
          </div>
        </div>

        {activeGame && (
          <div className="active-game-section">
            <div className="active-game-header">
              <span>🎮</span>
              <h3>Активная игра найдена!</h3>
            </div>
            <div className="game-actions">
              <button className="game-btn primary" onClick={() => navigate('/constructor')}>
                ✏️ Редактор карты
              </button>
              <button className="game-btn secondary" onClick={() => navigate('/game')}>
                ⚔️ Продолжить игру
              </button>
            </div>
          </div>
        )}

        <div className="features-section">
          <div className="feature-item">
            <div className="feature-icon">🎨</div>
            <div className="feature-title">Редактор областей</div>
            <div className="feature-desc">Создавайте регионы и настраивайте их</div>
          </div>
          <div className="feature-item">
            <div className="feature-icon">⚡</div>
            <div className="feature-title">Система ходов</div>
            <div className="feature-desc">Управляйте развитием во времени</div>
          </div>
          <div className="feature-item">
            <div className="feature-icon">🎯</div>
            <div className="feature-title">Фракции</div>
            <div className="feature-desc">Распределяйте территории между кланами</div>
          </div>
        </div>
        
      </div>
    </div>
  );
}