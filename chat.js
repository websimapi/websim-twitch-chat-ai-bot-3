// Store the TMI client globally
let client = null;
let botEnabled = false;
let lastMessageTime = Date.now();
let conversationHistory = [];
let volume = 0.5;
let newMessagesReceived = false;
let isPondering = false;
let messagesQueue = []; // Queue to collect messages while the bot is pondering
let processedMessageIds = new Set(); // Track processed message IDs
let longTermMemory = []; // Store important interactions for long-term context
let isSpeaking = false; // Track if TTS is currently speaking
let speechQueue = []; // Queue for TTS sentences
let popoutWindow = null; // Reference to popout window
let allChatMessages = []; // Store all chat messages for popout
let selectedVoice = null; // Selected voice for TTS
let advancedTTS = false; // Use advanced TTS models
let voiceCloneAudio = null; // Voice clone audio data
let availableVoices = []; // Available system voices

// Initialize elements
const channelInput = document.getElementById('channel-input');
const connectButton = document.getElementById('connect-btn');
const chatBox = document.getElementById('chat-box');
const statusDiv = document.getElementById('status');
const botToggle = document.getElementById('bot-enabled');
const botContext = document.getElementById('bot-context');
const volumeControl = document.getElementById('volume-control');
const stopSpeechButton = document.getElementById('stop-speech');
const themeSelect = document.getElementById('theme-select');
const popoutButton = document.getElementById('popout-chat');
const voiceSelect = document.getElementById('voice-select');
const advancedTTSToggle = document.getElementById('advanced-tts');
const voiceCloneUpload = document.getElementById('voice-clone-upload');
const voiceCloneStatus = document.getElementById('voice-clone-status');

// Theme handling
themeSelect.addEventListener('change', (e) => {
  document.documentElement.setAttribute('data-theme', e.target.value);
  localStorage.setItem('selectedTheme', e.target.value);
});

// Load saved theme
const savedTheme = localStorage.getItem('selectedTheme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
themeSelect.value = savedTheme;

// Popout chat functionality
popoutButton.addEventListener('click', () => {
  if (popoutWindow && !popoutWindow.closed) {
    popoutWindow.focus();
    return;
  }

  const popoutContent = createPopoutHTML();
  popoutWindow = window.open('', 'chatPopout', 'width=600,height=800,scrollbars=yes,resizable=yes');
  
  if (popoutWindow) {
    popoutWindow.document.write(popoutContent);
    popoutWindow.document.close();
    
    // Send current theme to popout
    popoutWindow.postMessage({
      type: 'setTheme',
      theme: savedTheme
    }, '*');
    
    // Send current messages to popout
    popoutWindow.postMessage({
      type: 'loadMessages',
      messages: allChatMessages
    }, '*');
    
    // Listen for theme changes in popout
    window.addEventListener('message', (event) => {
      if (event.source === popoutWindow && event.data.type === 'themeChange') {
        document.documentElement.setAttribute('data-theme', event.data.theme);
        themeSelect.value = event.data.theme;
        localStorage.setItem('selectedTheme', event.data.theme);
      }
    });
  }
});

function createPopoutHTML() {
  const currentTheme = themeSelect.value;
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Twitch Chat - Pop-out</title>
  <style>
    :root {
      /* Light theme (default) */
      --bg-color: #f0f0f0;
      --container-bg: white;
      --text-color: #333;
      --border-color: #ddd;
      --primary-color: #6441A4;
      --primary-hover: #7454B3;
      --chat-bg: #fff;
      --username-color: #6441A4;
      --bot-username-color: #2ecc71;
      --timestamp-color: #666;
    }

    [data-theme="dark"] {
      --bg-color: #1a1a1a;
      --container-bg: #2d2d2d;
      --text-color: #fff;
      --border-color: #444;
      --primary-color: #9147ff;
      --primary-hover: #a970ff;
      --chat-bg: #1e1e1e;
      --username-color: #9147ff;
      --bot-username-color: #00d4aa;
      --timestamp-color: #aaa;
    }

    [data-theme="purple"] {
      --bg-color: #2d1b69;
      --container-bg: #3d2b79;
      --text-color: #e8e8ff;
      --border-color: #5d4b99;
      --primary-color: #8b5cf6;
      --primary-hover: #a78bfa;
      --chat-bg: #1e1135;
      --username-color: #a78bfa;
      --bot-username-color: #34d399;
      --timestamp-color: #c4b5fd;
    }

    [data-theme="neon"] {
      --bg-color: #0a0a0a;
      --container-bg: #111;
      --text-color: #00ff41;
      --border-color: #00ff41;
      --primary-color: #ff0080;
      --primary-hover: #ff3399;
      --chat-bg: #050505;
      --username-color: #00ffff;
      --bot-username-color: #ffff00;
      --timestamp-color: #00ff41;
    }

    body {
      font-family: system-ui, -apple-system, sans-serif;
      margin: 0;
      padding: 10px;
      background: var(--bg-color);
      color: var(--text-color);
      transition: background-color 0.3s, color 0.3s;
    }

    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      padding: 10px;
      background: var(--container-bg);
      border-radius: 4px;
      border: 1px solid var(--border-color);
    }

    .theme-selector select {
      padding: 5px;
      background: var(--container-bg);
      color: var(--text-color);
      border: 1px solid var(--border-color);
      border-radius: 4px;
    }

    #popout-chat-box {
      height: calc(100vh - 80px);
      overflow-y: auto;
      border: 1px solid var(--border-color);
      border-radius: 4px;
      padding: 10px;
      background: var(--chat-bg);
    }

    .chat-message {
      padding: 4px 0;
      word-wrap: break-word;
    }

    .username {
      font-weight: bold;
      color: var(--username-color);
    }

    .bot-message .username {
      color: var(--bot-username-color);
    }

    .timestamp {
      color: var(--timestamp-color);
      font-size: 0.8em;
      margin-right: 5px;
    }
  </style>
</head>
<body data-theme="${currentTheme}">
  <div class="header">
    <h3>Twitch Chat</h3>
    <div class="theme-selector">
      <label for="popout-theme-select">Theme:</label>
      <select id="popout-theme-select">
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="purple">Purple</option>
        <option value="neon">Neon</option>
      </select>
    </div>
  </div>
  <div id="popout-chat-box"></div>

  <script>
    let chatMessages = [];
    const chatBox = document.getElementById('popout-chat-box');
    const themeSelect = document.getElementById('popout-theme-select');
    
    themeSelect.value = '${currentTheme}';
    
    themeSelect.addEventListener('change', (e) => {
      document.body.setAttribute('data-theme', e.target.value);
      window.opener.postMessage({
        type: 'themeChange',
        theme: e.target.value
      }, '*');
    });

    window.addEventListener('message', (event) => {
      if (event.data.type === 'newMessage') {
        addChatMessage(event.data.username, event.data.message, event.data.tags);
      } else if (event.data.type === 'loadMessages') {
        chatMessages = event.data.messages;
        renderAllMessages();
      } else if (event.data.type === 'setTheme') {
        document.body.setAttribute('data-theme', event.data.theme);
        themeSelect.value = event.data.theme;
      }
    });

    function addChatMessage(username, message, tags) {
      const messageDiv = document.createElement('div');
      messageDiv.className = 'chat-message';
      if (tags.bot) {
        messageDiv.className += ' bot-message';
      }

      const timestamp = new Date().toLocaleTimeString();
      const timestampSpan = document.createElement('span');
      timestampSpan.className = 'timestamp';
      timestampSpan.textContent = timestamp;
      messageDiv.appendChild(timestampSpan);

      const usernameSpan = document.createElement('span');
      usernameSpan.className = 'username';
      usernameSpan.textContent = username;
      messageDiv.appendChild(usernameSpan);

      const messageText = document.createElement('span');
      messageText.textContent = `: ${message}`;
      messageDiv.appendChild(messageText);

      chatBox.appendChild(messageDiv);
      chatBox.scrollTop = chatBox.scrollHeight;

      while (chatBox.children.length > 1000) {
        chatBox.removeChild(chatBox.firstChild);
      }
    }

    function renderAllMessages() {
      chatBox.innerHTML = '';
      chatMessages.forEach(msg => {
        addChatMessage(msg.username, msg.message, msg.tags);
      });
    }
  </script>
</body>
</html>`;
}

function sendMessageToPopout(username, message, tags) {
  if (popoutWindow && !popoutWindow.closed) {
    popoutWindow.postMessage({
      type: 'newMessage',
      username: username,
      message: message,
      tags: tags
    }, '*');
  }
}

// Setup volume control
volumeControl.addEventListener('input', (e) => {
  volume = parseFloat(e.target.value);
});

// Handle bot toggle
botToggle.addEventListener('change', (e) => {
  botEnabled = e.target.checked;
  if (botEnabled) {
    speak("AI bot activated. I'll be monitoring the chat.");
    // Start the bot response loop when activated
    checkForBotResponse();
  }
});

// Handle connect/disconnect
connectButton.addEventListener('click', () => {
  if (client && client.readyState() === 'OPEN') {
    disconnectFromChat();
  } else {
    connectToChat();
  }
});

function connectToChat() {
  const channel = channelInput.value.toLowerCase().trim();
  
  if (!channel) {
    alert('Please enter a channel name');
    return;
  }

  // Create new client using window.tmi.Client
  try {
    client = new window.tmi.Client({
      connection: {
        secure: true,
        reconnect: true
      },
      channels: [channel]
    });

    // Handle connection
    client.connect()
      .then(() => {
        console.log('Successfully connected to Twitch');
      })
      .catch(err => {
        console.error('Error connecting to Twitch:', err);
        statusDiv.className = 'status disconnected';
        statusDiv.textContent = `Connection error: ${err.message}`;
      });

    // Setup event handlers
    client.on('connected', () => {
      statusDiv.className = 'status connected';
      statusDiv.textContent = `Connected to ${channel}'s chat`;
      connectButton.textContent = 'Disconnect';
    });

    client.on('disconnected', () => {
      statusDiv.className = 'status disconnected';
      statusDiv.textContent = 'Disconnected from chat';
      connectButton.textContent = 'Connect';
    });

    client.on('message', async (channel, tags, message, self) => {
      addChatMessage(tags['display-name'], message, tags);
      
      if (botEnabled && !self) {
        try {
          // Generate a unique identifier for this message
          const messageId = `${tags.id || tags['user-id']}_${Date.now()}`;
          
          // Add message to conversation history with user info
          conversationHistory.push({
            role: "user",
            content: `${tags['display-name']}: ${message}`,
            messageId: messageId,
            username: tags['display-name'],
            timestamp: Date.now()
          });
          
          // Keep only last 10 messages for recent context
          if (conversationHistory.length > 10) {
            // Before removing, check if any important messages should be saved to long-term memory
            const oldestMessage = conversationHistory.shift();
            if (oldestMessage.isImportant) {
              // If marked as important, save to long-term memory
              longTermMemory.push(oldestMessage);
              // Keep long-term memory manageable (max 20 items)
              if (longTermMemory.length > 20) {
                longTermMemory.shift();
              }
            }
          }
          
          // Signal that new messages have been received
          newMessagesReceived = true;
          
          // Add to messages queue for processing
          messagesQueue.push({
            username: tags['display-name'],
            message: message,
            messageId: messageId,
            userId: tags['user-id']
          });
        } catch (error) {
          console.error('Error processing message:', error);
        }
      }
    });
  } catch (error) {
    console.error('Error setting up Twitch client:', error);
    statusDiv.className = 'status disconnected';
    statusDiv.textContent = `Error: ${error.message}`;
  }
}

// Check if any message in the queue refers to a previously processed message
function isReferringToPreviousMessage(message) {
  // Simple check - see if any usernames from processed messages appear in this new message
  for (const msgId of processedMessageIds) {
    const msgInfo = conversationHistory.find(msg => msg.messageId === msgId);
    if (msgInfo && message.toLowerCase().includes(msgInfo.username.toLowerCase())) {
      return true;
    }
  }
  return false;
}

// Generate bot response using context and recent messages
async function generateBotResponse(newMessages) {
  try {
    if (!newMessages || newMessages.length === 0) {
      return null;
    }

    const botContext = botContext.value.trim();
    
    // Build context for the AI
    let contextPrompt = "You are a helpful AI chat bot for a Twitch stream. ";
    
    if (botContext) {
      contextPrompt += `Your personality and context: ${botContext}\n\n`;
    }
    
    // Add long-term memory context
    if (longTermMemory.length > 0) {
      contextPrompt += "Long-term conversation context:\n";
      longTermMemory.forEach(memory => {
        contextPrompt += `${memory.content}\n`;
      });
      contextPrompt += "\n";
    }
    
    // Add recent conversation history
    if (conversationHistory.length > 0) {
      contextPrompt += "Recent chat history:\n";
      conversationHistory.slice(-5).forEach(msg => {
        contextPrompt += `${msg.content}\n`;
      });
      contextPrompt += "\n";
    }
    
    // Add current messages to respond to
    contextPrompt += "New messages to respond to:\n";
    newMessages.forEach(msg => {
      contextPrompt += `${msg.username}: ${msg.message}\n`;
    });
    
    contextPrompt += "\nPlease respond naturally and conversationally as the AI bot. Keep responses concise (1-2 sentences max). Be engaging and friendly.";
    
    // For now, use fallback response since no AI API is configured
    // In a real implementation, you would send contextPrompt to an AI API here
    console.log("Bot context for AI:", contextPrompt);
    
    // Use the existing fallback response system
    return generateFallbackResponse(newMessages, botContext);
    
  } catch (error) {
    console.error('Error in generateBotResponse:', error);
    return generateFallbackResponse(newMessages, botContext.value.trim());
  }
}

// Separate function to check if the bot should respond
function checkForBotResponse() {
  if (!botEnabled) return;

  const now = Date.now();
  const timeElapsed = now - lastMessageTime;
  
  // Check if we have new messages, enough time has passed, and bot isn't already pondering
  if (newMessagesReceived && timeElapsed > 7000 && !isPondering && messagesQueue.length > 0) {
    // Filter out messages the bot has already directly responded to
    // unless someone else is referring to them
    const newMessages = messagesQueue.filter(msg => {
      const alreadyProcessed = processedMessageIds.has(msg.messageId);
      const isReferenced = isReferringToPreviousMessage(msg.message);
      
      // Keep messages that are either new (not processed) or being referenced by others
      return !alreadyProcessed || isReferenced;
    });
    
    // Only proceed if there are valid messages to respond to
    if (newMessages.length > 0) {
      isPondering = true;
      newMessagesReceived = false;
      
      // Visual indicator that the bot is thinking (optional)
      console.log("Bot is pondering a response...");
      
      // Generate response after a short "pondering" delay (500-1500ms)
      const ponderTime = Math.random() * 1000 + 500;
      setTimeout(() => {
        generateBotResponse(newMessages)
          .then(botResponse => {
            if (botResponse && client) {
              try {
                const channel = client.getChannels()[0];
                client.say(channel, botResponse)
                  .catch(err => console.error('Error sending message to channel:', err));
                
                speak(botResponse);
                lastMessageTime = Date.now();
                
                // Mark all messages in this batch as processed
                newMessages.forEach(msg => {
                  processedMessageIds.add(msg.messageId);
                });
                
                // Add bot's response to conversation history
                conversationHistory.push({
                  role: "assistant",
                  content: botResponse,
                  timestamp: Date.now()
                });
                
                // Clear the messages queue of processed messages
                messagesQueue = messagesQueue.filter(msg => !processedMessageIds.has(msg.messageId));
              } catch (err) {
                console.error('Error in bot response handling:', err);
              }
            }
            isPondering = false;
          })
          .catch(err => {
            console.error('Error generating response:', err);
            isPondering = false;
          });
      }, ponderTime);
    } else {
      // No new messages to respond to
      newMessagesReceived = false;
    }
  }
  
  // Continue checking every second
  setTimeout(checkForBotResponse, 1000);
}

function speak(text) {
  if (!('speechSynthesis' in window)) return;
  
  // Cancel any ongoing speech if requested to speak something new
  if (isSpeaking) {
    speechSynthesis.cancel();
    isSpeaking = false;
  }
  
  try {
    // Check if voice cloning is available and should be used
    if (voiceCloneAudio && advancedTTS) {
      speakWithVoiceClone(text);
    } else if (advancedTTS) {
      speakWithAdvancedTTS(text);
    } else {
      // Standard TTS
      const sentences = splitIntoSentences(text);
      speechQueue = [...speechQueue, ...sentences];
      
      if (!isSpeaking) {
        processSpeechQueue();
      }
    }
  } catch (error) {
    console.error('Error with speech synthesis:', error);
  }
}

async function speakWithVoiceClone(text) {
  try {
    voiceCloneStatus.textContent = 'Generating speech with voice clone...';
    voiceCloneStatus.className = 'upload-status processing';
    
    // Simulate API call to voice cloning service
    // In a real implementation, you would send the text and voice sample to a service
    await new Promise(resolve => setTimeout(resolve, 2000)); // Simulate processing time
    
    // For now, fall back to standard TTS with a notification
    console.log('Voice cloning would be processed here with text:', text);
    voiceCloneStatus.textContent = 'Voice clone ready (demo mode - using standard TTS)';
    voiceCloneStatus.className = 'upload-status success';
    
    // Fall back to standard TTS for demo
    const sentences = splitIntoSentences(text);
    speechQueue = [...speechQueue, ...sentences];
    
    if (!isSpeaking) {
      processSpeechQueue();
    }
  } catch (error) {
    console.error('Voice cloning error:', error);
    voiceCloneStatus.textContent = 'Error uploading voice sample';
    voiceCloneStatus.className = 'upload-status error';
    
    // Fall back to standard TTS
    speak(text);
  }
}

async function speakWithAdvancedTTS(text) {
  try {
    console.log('Using advanced TTS for:', text);
    
    // Simulate advanced TTS processing delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // In a real implementation, you would call an advanced TTS API here
    // For now, use standard TTS with enhanced settings
    const sentences = splitIntoSentences(text);
    speechQueue = [...speechQueue, ...sentences];
    
    if (!isSpeaking) {
      processSpeechQueue();
    }
  } catch (error) {
    console.error('Advanced TTS error:', error);
    // Fall back to standard TTS
    const sentences = splitIntoSentences(text);
    speechQueue = [...speechQueue, ...sentences];
    
    if (!isSpeaking) {
      processSpeechQueue();
    }
  }
}

// Split text into natural sentences
function splitIntoSentences(text) {
  if (!text) return [];
  
  // Match sentence endings (., !, ?) followed by space or end of string
  // But be careful with common abbreviations, decimals, etc.
  const sentenceRegex = /[.!?]+(?=\s|$)/g;
  
  // First, handle cases like "Dr.", "Mr.", etc. by temporarily replacing them
  const preserveAbbreviations = text
    .replace(/Mr\./g, "Mr#DOT#")
    .replace(/Mrs\./g, "Mrs#DOT#")
    .replace(/Dr\./g, "Dr#DOT#")
    .replace(/Ph\.D\./g, "PhD#DOT#")
    .replace(/etc\./g, "etc#DOT#")
    .replace(/vs\./g, "vs#DOT#")
    .replace(/i\.e\./g, "ie#DOT#")
    .replace(/e\.g\./g, "eg#DOT#");
  
  // Split by the regex
  let sentences = [];
  let lastIndex = 0;
  let match;
  
  // Find all sentence boundaries
  while ((match = sentenceRegex.exec(preserveAbbreviations)) !== null) {
    // Extract the sentence and restore the original punctuation
    const sentence = preserveAbbreviations
      .substring(lastIndex, match.index + match[0].length)
      .replace(/#DOT#/g, ".");
    
    sentences.push(sentence.trim());
    lastIndex = match.index + match[0].length;
  }
  
  // Add the last part if it exists
  if (lastIndex < preserveAbbreviations.length) {
    const lastSentence = preserveAbbreviations
      .substring(lastIndex)
      .replace(/#DOT#/g, ".");
    
    if (lastSentence.trim()) {
      sentences.push(lastSentence.trim());
    }
  }
  
  // If no sentences were found (no punctuation), treat the whole text as one sentence
  if (sentences.length === 0 && text.trim()) {
    sentences.push(text.trim());
  }
  
  return sentences;
}

// Process the speech queue one sentence at a time
function processSpeechQueue() {
  if (speechQueue.length === 0) {
    isSpeaking = false;
    return;
  }
  
  isSpeaking = true;
  const sentence = speechQueue.shift();
  
  const utterance = new SpeechSynthesisUtterance(sentence);
  utterance.volume = volume;
  
  // Apply selected voice if available
  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }
  
  // Enhance quality for advanced TTS mode
  if (advancedTTS) {
    utterance.rate = 0.9; // Slightly slower for better quality
    utterance.pitch = 1.0;
  }
  
  // When this sentence is done, proceed to the next one
  utterance.onend = () => {
    processSpeechQueue();
  };
  
  // If there's an error, continue with the next sentence
  utterance.onerror = (error) => {
    console.error('TTS error:', error);
    processSpeechQueue();
  };
  
  speechSynthesis.speak(utterance);
}

// Generate intelligent fallback responses when no AI API is available
function generateFallbackResponse(newMessages, botContext) {
  const primaryMessage = newMessages[newMessages.length - 1];
  const message = primaryMessage.message.toLowerCase();
  const username = primaryMessage.username;
  
  // Greeting responses
  if (message.includes('hello') || message.includes('hi ') || message.includes('hey')) {
    const greetings = [
      `Hey there ${username}! 👋`,
      `Hello ${username}! How's it going?`,
      `Hi ${username}! Welcome to the stream!`,
      `Hey ${username}! Good to see you here!`
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }
  
  // Question responses
  if (message.includes('?')) {
    const questionResponses = [
      `That's a great question ${username}! Let me think about that...`,
      `Interesting question! What do you think, chat?`,
      `Good point ${username}! I'd love to hear more thoughts on this.`,
      `That's something worth discussing, ${username}!`
    ];
    return questionResponses[Math.floor(Math.random() * questionResponses.length)];
  }
  
  // Thanks responses
  if (message.includes('thank') || message.includes('thx')) {
    const thankResponses = [
      `You're welcome ${username}! 😊`,
      `Anytime ${username}! Happy to help!`,
      `No problem at all ${username}!`,
      `Glad I could help ${username}!`
    ];
    return thankResponses[Math.floor(Math.random() * thankResponses.length)];
  }
  
  // Bot-specific responses
  if (message.includes('bot') || message.includes('ai')) {
    const botResponses = [
      `Yes, I'm an AI bot here to chat with everyone! 🤖`,
      `That's me! Just a friendly bot trying to keep the conversation going.`,
      `Beep boop! AI bot at your service ${username}!`,
      `I'm the resident AI assistant! How can I help make the stream more fun?`
    ];
    return botResponses[Math.floor(Math.random() * botResponses.length)];
  }
  
  // Stream-related responses
  if (message.includes('stream') || message.includes('streamer')) {
    const streamResponses = [
      `This stream is awesome! Thanks for being part of the community ${username}!`,
      `Great to have you watching ${username}! Hope you're enjoying the stream!`,
      `The stream energy is amazing today! What's everyone's favorite part so far?`,
      `Love the stream vibes! ${username}, what brought you here today?`
    ];
    return streamResponses[Math.floor(Math.random() * streamResponses.length)];
  }
  
  // Generic engaging responses
  const genericResponses = [
    `Interesting point ${username}! What does everyone else think?`,
    `That's cool ${username}! Tell us more about that.`,
    `Nice to see you active in chat ${username}!`,
    `${username} bringing the good energy to chat! 🔥`,
    `Love the discussion happening here! Keep it going ${username}!`,
    `${username} always has something interesting to say!`,
    `Chat is so active today! Thanks for contributing ${username}!`
  ];
  
  return genericResponses[Math.floor(Math.random() * genericResponses.length)];
}

// Handle stop speech button
stopSpeechButton.addEventListener('click', () => {
  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
    isSpeaking = false;
    speechQueue = [];
    console.log('Speech stopped');
  }
});

function disconnectFromChat() {
  if (client) {
    try {
      // Cancel any ongoing speech when disconnecting
      if (isSpeaking) {
        speechSynthesis.cancel();
        isSpeaking = false;
        speechQueue = [];
      }
      
      client.disconnect()
        .then(() => {
          console.log('Successfully disconnected from Twitch');
          client = null;
        })
        .catch(err => {
          console.error('Error disconnecting from Twitch:', err);
        });
    } catch (error) {
      console.error('Error during disconnect:', error);
      client = null;
    }
  }
}

function addChatMessage(username, message, tags) {
  try {
    // Store message for popout
    allChatMessages.push({ username, message, tags });
    
    // Keep only last 1000 messages
    if (allChatMessages.length > 1000) {
      allChatMessages.shift();
    }
    
    // Send to popout if open
    sendMessageToPopout(username, message, tags);

    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    if (tags.bot) {
      messageDiv.className += ' bot-message';
    }

    // Add timestamp
    const timestamp = new Date().toLocaleTimeString();
    const timestampSpan = document.createElement('span');
    timestampSpan.className = 'timestamp';
    timestampSpan.textContent = timestamp;
    messageDiv.appendChild(timestampSpan);

    // Add username
    const usernameSpan = document.createElement('span');
    usernameSpan.className = 'username';
    usernameSpan.textContent = username;
    messageDiv.appendChild(usernameSpan);

    // Add message
    const messageText = document.createElement('span');
    messageText.textContent = `: ${message}`;
    messageDiv.appendChild(messageText);

    // Add to chat box and scroll to bottom
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;

    // Limit messages to prevent memory issues
    while (chatBox.children.length > 500) {
      chatBox.removeChild(chatBox.firstChild);
    }
  } catch (error) {
    console.error('Error adding chat message to UI:', error);
  }
}

// Handle Enter key in input
channelInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    connectButton.click();
  }
});

// Voice control setup
function initializeVoices() {
  if ('speechSynthesis' in window) {
    const updateVoices = () => {
      availableVoices = speechSynthesis.getVoices();
      populateVoiceSelect();
    };
    
    updateVoices();
    speechSynthesis.onvoiceschanged = updateVoices;
  }
}

function populateVoiceSelect() {
  voiceSelect.innerHTML = '<option value="default">Default</option>';
  
  availableVoices.forEach((voice, index) => {
    const option = document.createElement('option');
    option.value = index;
    option.textContent = `${voice.name} (${voice.lang})`;
    voiceSelect.appendChild(option);
  });
}

// Voice selection event listener
voiceSelect.addEventListener('change', (e) => {
  if (e.target.value === 'default') {
    selectedVoice = null;
  } else {
    selectedVoice = availableVoices[parseInt(e.target.value)];
  }
});

// Advanced TTS toggle
advancedTTSToggle.addEventListener('change', (e) => {
  advancedTTS = e.target.checked;
});

// Voice clone upload handler
voiceCloneUpload.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) {
    voiceCloneStatus.textContent = 'Processing voice sample...';
    voiceCloneStatus.className = 'upload-status processing';
    
    const reader = new FileReader();
    reader.onload = (event) => {
      voiceCloneAudio = event.target.result;
      voiceCloneStatus.textContent = 'Voice sample uploaded successfully';
      voiceCloneStatus.className = 'upload-status success';
      
      // In a real implementation, you would send this to a voice cloning service
      console.log('Voice clone audio uploaded:', file.name);
    };
    
    reader.onerror = () => {
      voiceCloneStatus.textContent = 'Error uploading voice sample';
      voiceCloneStatus.className = 'upload-status error';
    };
    
    reader.readAsDataURL(file);
  }
});

// Initialize voices on page load
initializeVoices();

// Global error handler for unhandled promise rejections
window.addEventListener('unhandledrejection', function(event) {
  console.error('Unhandled promise rejection:', event.reason);
});