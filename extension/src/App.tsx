import { ChatWidget } from './components/ChatWidget';
import { useChat } from './hooks/useChat';

function App() {
  const chatState = useChat();

  return (
    <ChatWidget {...chatState} />
  );
}

export default App;
