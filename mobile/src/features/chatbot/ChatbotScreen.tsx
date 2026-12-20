import React, { ComponentRef, useEffect, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  ChatMessage,
  ChatSession,
  TriageAssessment,
  UrgencyLevel,
} from './chatbotTypes';
import { evaluateDistressMessage } from './chatbotApi';
import { loadChatSessions, saveChatSessions } from './chatHistoryStore';

const QUICK_PROMPTS = [
  'Someone is following me back to hostel',
  'I am being cyberbullied in a group chat',
  'Saya rasa sangat tertekan dan cemas',
  'Someone is threatening to hurt me now',
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    sender: 'bot',
    text: 'Hello, I am your SafeSpace 24/7 First Responder. Everything you share here is confidential. Tell me what happened or how you are feeling (in English or Bahasa Malaysia), and I will assess the situation and guide you to the right support.',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
}

function createNewSession(): ChatSession {
  return {
    id: `session-${Date.now()}`,
    title: 'New Conversation',
    updatedAt: new Date().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    messages: [createWelcomeMessage()],
  };
}

function buildSessionTitle(firstUserText: string): string {
  const clean = firstUserText.trim().replace(/\s+/g, ' ');
  return clean.length > 36 ? `${clean.slice(0, 36)}...` : clean;
}

function getUrgencyBadgeStyle(level: UrgencyLevel) {
  switch (level) {
    case 5:
      return { bg: '#FEE2E2', border: '#DC2626', text: '#991B1B' };
    case 4:
      return { bg: '#FFEDD5', border: '#EA580C', text: '#9A3412' };
    case 3:
      return { bg: '#FEF3C7', border: '#D97706', text: '#92400E' };
    case 2:
      return { bg: '#E0F2FE', border: '#0284C7', text: '#075985' };
    default:
      return { bg: '#E8F5E9', border: '#2E7D32', text: '#1B5E20' };
  }
}

export default function ChatbotScreen() {
  const router = useRouter();
  const scrollViewRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const currentUserId = authService.getCurrentUser()?.userId || 'USR-STUDENT-01';

  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  const [inputText, setInputText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [engineMode, setEngineMode] = useState<'LIVE_AI' | 'LOCAL_FALLBACK'>('LOCAL_FALLBACK');

  useEffect(() => {
    let mounted = true;
    loadChatSessions(currentUserId).then((stored) => {
      if (!mounted) return;
      if (stored.length > 0) {
        setSessions(stored);
        setActiveSessionId(stored[0].id);
        setMessages(stored[0].messages);
      } else {
        const fresh = createNewSession();
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
        setMessages(fresh.messages);
      }
    });
    return () => {
      mounted = false;
    };
  }, [currentUserId]);

  const persistCurrentSession = (
    updatedMessages: ChatMessage[],
    latestAssessment?: TriageAssessment
  ) => {
    const firstUserMsg = updatedMessages.find((m) => m.sender === 'user');
    const nowLabel = new Date().toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    setSessions((prev) => {
      const targetId = activeSessionId || `session-${Date.now()}`;
      const existing = prev.find((s) => s.id === targetId);
      const nextHighest = latestAssessment
        ? (Math.max(
            existing?.highestUrgency ?? 1,
            latestAssessment.urgencyLevel
          ) as UrgencyLevel)
        : existing?.highestUrgency;

      const updatedSession: ChatSession = {
        id: targetId,
        title: firstUserMsg ? buildSessionTitle(firstUserMsg.text) : 'New Conversation',
        updatedAt: nowLabel,
        highestUrgency: nextHighest,
        messages: updatedMessages,
      };

      const others = prev.filter((s) => s.id !== targetId);
      const nextList = [updatedSession, ...others];
      void saveChatSessions(currentUserId, nextList);
      return nextList;
    });
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleStartNewChat = () => {
    if (isAnalyzing) return;
    const fresh = createNewSession();
    setActiveSessionId(fresh.id);
    setMessages(fresh.messages);
    setInputText('');
    setShowHistoryModal(false);

    setSessions((prev) => {
      const nonEmpty = prev.filter((s) => s.messages.some((m) => m.sender === 'user'));
      const nextList = [fresh, ...nonEmpty];
      void saveChatSessions(currentUserId, nextList);
      return nextList;
    });
  };

  const handleSelectSession = (session: ChatSession) => {
    if (isAnalyzing) return;
    setActiveSessionId(session.id);
    setMessages(session.messages);
    setShowHistoryModal(false);
    scrollToBottom();
  };

  const handleDeleteSession = (sessionId: string) => {
    const remaining = sessions.filter((s) => s.id !== sessionId);
    if (remaining.length === 0) {
      const fresh = createNewSession();
      setSessions([fresh]);
      setActiveSessionId(fresh.id);
      setMessages(fresh.messages);
      void saveChatSessions(currentUserId, [fresh]);
      return;
    }

    setSessions(remaining);
    void saveChatSessions(currentUserId, remaining);

    if (sessionId === activeSessionId) {
      setActiveSessionId(remaining[0].id);
      setMessages(remaining[0].messages);
    }
  };

  const handleClearAllHistory = () => {
    const fresh = createNewSession();
    setSessions([fresh]);
    setActiveSessionId(fresh.id);
    setMessages(fresh.messages);
    setShowHistoryModal(false);
    void saveChatSessions(currentUserId, [fresh]);
  };

  const navigateToPrefilledReport = (assessment?: TriageAssessment, fallbackText?: string) => {
    const summaryText =
      assessment?.reportSummary ||
      fallbackText ||
      'Incident reported via SafeSpace 24/7 First Responder Chatbot.';

    router.push({
      pathname: '/reports',
      params: {
        prefillCategory: assessment?.reportCategory || 'Other',
        prefillDescription: summaryText,
      },
    } as any);
  };

  const handleSendMessage = async (presetText?: string) => {
    const trimmed = (presetText ?? inputText).trim();
    if (!trimmed || isAnalyzing) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: now,
    };

    const previousMessages = [...messages];
    const withUserMsg = [...messages, userMsg];
    setMessages(withUserMsg);
    persistCurrentSession(withUserMsg);

    if (!presetText) setInputText('');
    setIsAnalyzing(true);
    scrollToBottom();

    try {
      const { assessment, source } = await evaluateDistressMessage(
        trimmed,
        currentUserId,
        previousMessages
      );
      setEngineMode(source);

      const botMsg: ChatMessage = {
        id: `bot-${Date.now() + 1}`,
        sender: 'bot',
        text: assessment.botReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        assessment,
      };
      const withBotMsg = [...withUserMsg, botMsg];
      setMessages(withBotMsg);
      persistCurrentSession(withBotMsg, assessment);
    } catch {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: 'bot',
        text: 'I encountered an issue analyzing your message. If you are in danger, please tap SOS or dial 999 immediately.',
        timestamp: now,
      };
      const withErr = [...withUserMsg, errMsg];
      setMessages(withErr);
      persistCurrentSession(withErr);
    } finally {
      setIsAnalyzing(false);
      scrollToBottom();
    }
  };

  const handleDirectCall = async (phone: string) => {
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      Alert.alert('Emergency Dialer', `Please dial ${phone} on your phone.`);
    }
  };

  const handleOpenWhatsApp = async (waNumber: string) => {
    const digits = waNumber.replace(/[^\d]/g, '');
    const waUrl = `https://wa.me/${digits}`;
    try {
      await Linking.openURL(waUrl);
    } catch {
      Alert.alert('WhatsApp Unavailable', `Please message +${digits} on WhatsApp.`);
    }
  };

  const handleActionPress = async (assessment: TriageAssessment) => {
    if (assessment.targetRoute === '/reports') {
      navigateToPrefilledReport(assessment);
      return;
    }

    if (assessment.targetRoute) {
      router.push(assessment.targetRoute as any);
      return;
    }

    if (assessment.helplineNumber) {
      await handleDirectCall(assessment.helplineNumber);
      return;
    }

    if (assessment.whatsappNumber) {
      await handleOpenWhatsApp(assessment.whatsappNumber);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flexContainer}
          behavior="padding"
          keyboardVerticalOffset={
          Platform.OS === 'ios' ? 90 : (StatusBar.currentHeight ?? 24) + 56
        }
      >
        {/* Top Confidential Status Banner with History & New Chat */}
        <View style={styles.headerBanner}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, paddingRight: 6 }}>
              <View style={styles.headerTopRow}>
                <View style={styles.statusDot} />
                <Text style={styles.headerTitle} numberOfLines={1}>
                  NLP Triage First Responder
                </Text>
              </View>
              <Text style={styles.headerSubtitle} numberOfLines={1}>
                {engineMode === 'LIVE_AI'
                  ? '● Live AI Connected (EN / BM)'
                  : '● Offline Triage Ready (EN / BM)'}
              </Text>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                style={[styles.historyBtn, isAnalyzing && { opacity: 0.5 }]}
                onPress={() => setShowHistoryModal(true)}
                disabled={isAnalyzing}
                accessibilityRole="button"
                accessibilityLabel="View chat history"
              >
                <Text style={styles.historyBtnText}>☰ ({sessions.length})</Text>
              </Pressable>

              <Pressable
                style={[styles.resetBtn, isAnalyzing && { opacity: 0.5 }]}
                onPress={handleStartNewChat}
                disabled={isAnalyzing}
                accessibilityRole="button"
                accessibilityLabel="Start new chat"
              >
                <Text style={styles.resetBtnText}>+ New</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Chat Message Feed */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.chatScroll}
          contentContainerStyle={styles.chatContent}
          onContentSizeChange={scrollToBottom}
        >
          {messages.map((msg) => {
            const isUser = msg.sender === 'user';
            const badgeColors = msg.assessment
              ? getUrgencyBadgeStyle(msg.assessment.urgencyLevel)
              : null;

            return (
              <View
                key={msg.id}
                style={[styles.messageWrapper, isUser ? styles.userWrapper : styles.botWrapper]}
              >
                <View style={[styles.bubble, isUser ? styles.userBubble : styles.botBubble]}>
                  {!isUser && msg.assessment && badgeColors && (
                    <View
                      style={[
                        styles.urgencyBadge,
                        { backgroundColor: badgeColors.bg, borderColor: badgeColors.border },
                      ]}
                    >
                      <Text style={[styles.urgencyBadgeText, { color: badgeColors.text }]}>
                        LEVEL {msg.assessment.urgencyLevel}/5 • {msg.assessment.riskLabel}
                      </Text>
                    </View>
                  )}

                  {!isUser && msg.assessment && (
                    <Text style={styles.categoryTag}>
                      Detected: {msg.assessment.detectedCategory}
                    </Text>
                  )}

                  <Text style={[styles.messageText, isUser ? styles.userText : styles.botText]}>
                    {msg.text}
                  </Text>

                  <Text style={[styles.timestamp, isUser ? styles.userTime : styles.botTime]}>
                    {msg.timestamp}
                  </Text>
                </View>

                {/* Dynamic Action & Emergency Routing Card */}
                {!isUser && msg.assessment && msg.assessment.urgencyLevel >= 2 && (
                  <View
                    style={[
                      styles.actionCard,
                      msg.assessment.urgencyLevel >= 4 && styles.actionCardCritical,
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionTitle,
                        msg.assessment.urgencyLevel >= 4 && styles.actionTitleCritical,
                      ]}
                    >
                      {msg.assessment.actionTitle}
                    </Text>
                    <Text style={styles.actionDesc}>{msg.assessment.actionDescription}</Text>

                    {/* 1st Button (Primary): Befrienders KL 24/7 Call for Level 2 (or route/999 for Levels 3-5) */}
                    <Pressable
                      style={[
                        styles.primaryActionBtn,
                        msg.assessment.urgencyLevel >= 4 && styles.criticalActionBtn,
                      ]}
                      onPress={() => void handleActionPress(msg.assessment!)}
                      accessibilityRole="button"
                    >
                      <Text style={styles.primaryActionBtnText}>
                        {msg.assessment.primaryButtonLabel}
                      </Text>
                    </Pressable>

                    {/* 2nd & 3rd Buttons for Level 2: MIASA 24/7 WhatsApp + USM Unit Kaunseling Call */}
                    {msg.assessment.actionType === 'COUNSELING_SUPPORT' && (
                      <>
                        <Pressable
                          style={styles.secondaryActionBtn}
                          onPress={() =>
                            void handleOpenWhatsApp(
                              msg.assessment!.whatsappNumber || '60397656088'
                            )
                          }
                          accessibilityRole="button"
                        >
                          <Text style={styles.secondaryActionBtnText}>
                            {msg.assessment.whatsappButtonLabel ||
                              'WhatsApp MIASA 24/7 (03-97656088)'}
                          </Text>
                        </Pressable>

                        <Pressable
                          style={styles.secondaryActionBtn}
                          onPress={() =>
                            void handleDirectCall(
                              msg.assessment!.secondaryHelplineNumber || '04-6535836'
                            )
                          }
                          accessibilityRole="button"
                        >
                          <Text style={styles.secondaryActionBtnText}>
                            {msg.assessment.secondaryButtonLabel ||
                              'Call USM Unit Kaunseling (04-6535836)'}
                          </Text>
                        </Pressable>
                      </>
                    )}

                    {/* Pre-Filled Incident Report Handoff for Levels 3 & 4 */}
                    {(msg.assessment.urgencyLevel === 3 || msg.assessment.urgencyLevel === 4) && (
                      <Pressable
                        style={styles.secondaryActionBtn}
                        onPress={() => navigateToPrefilledReport(msg.assessment)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.secondaryActionBtnText}>
                          Draft Pre-Filled Incident Report ({msg.assessment.reportCategory || 'Report'})
                        </Text>
                      </Pressable>
                    )}

                    {msg.assessment.urgencyLevel === 5 && msg.assessment.helplineNumber && (
                      <Pressable
                        style={styles.secondaryCallBtn}
                        onPress={() => void handleDirectCall(msg.assessment!.helplineNumber!)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.secondaryCallBtnText}>Dial 999 Immediately</Text>
                      </Pressable>
                    )}
                  </View>
                )}
              </View>
            );
          })}

          {isAnalyzing && (
            <View style={styles.typingRow}>
              <ActivityIndicator size="small" color="#247D78" />
              <Text style={styles.typingText}>Analyzing risk level & preparing guidance...</Text>
            </View>
          )}
        </ScrollView>

        {/* Quick-Prompt Suggestion Chips */}
        <View style={styles.quickPromptsContainer}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {QUICK_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                style={styles.promptChip}
                onPress={() => void handleSendMessage(prompt)}
                disabled={isAnalyzing}
              >
                <Text style={styles.promptChipText}>{prompt}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Bottom Text Input Bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Describe what happened (EN / BM)..."
            placeholderTextColor="#8A9BA8"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
            onSubmitEditing={() => void handleSendMessage()}
          />
          <Pressable
            style={[
              styles.sendBtn,
              (!inputText.trim() || isAnalyzing) && styles.sendBtnDisabled,
            ]}
            onPress={() => void handleSendMessage()}
            disabled={!inputText.trim() || isAnalyzing}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Text style={styles.sendBtnText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Gemini-Style Local Chat History Modal */}
      <Modal
        visible={showHistoryModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowHistoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.historyModalCard}>
            <View style={styles.historyModalHeader}>
              <View>
                <Text style={styles.historyModalTitle}>Saved Conversations</Text>
                <Text style={styles.historyModalSubtitle}>
                  Stored privately on this device only
                </Text>
              </View>
              <Pressable
                style={styles.closeModalBtn}
                onPress={() => setShowHistoryModal(false)}
              >
                <Text style={styles.closeModalBtnText}>✕</Text>
              </Pressable>
            </View>

            <Pressable style={styles.newChatBannerBtn} onPress={handleStartNewChat}>
              <Text style={styles.newChatBannerBtnText}>+ Start New Confidential Chat</Text>
            </Pressable>

            <ScrollView style={styles.historyListScroll}>
              {sessions.map((session) => {
                const isCurrent = session.id === activeSessionId;
                const badgeStyle = session.highestUrgency
                  ? getUrgencyBadgeStyle(session.highestUrgency)
                  : null;

                return (
                  <View
                    key={session.id}
                    style={[
                      styles.sessionRow,
                      isCurrent && styles.sessionRowActive,
                    ]}
                  >
                    <Pressable
                      style={styles.sessionInfoArea}
                      onPress={() => handleSelectSession(session)}
                    >
                      <Text style={styles.sessionTitle} numberOfLines={1}>
                        {session.title}
                      </Text>
                      <View style={styles.sessionMetaRow}>
                        <Text style={styles.sessionDate}>{session.updatedAt}</Text>
                        {session.highestUrgency && badgeStyle && (
                          <View
                            style={[
                              styles.miniRiskPill,
                              {
                                backgroundColor: badgeStyle.bg,
                                borderColor: badgeStyle.border,
                              },
                            ]}
                          >
                            <Text style={[styles.miniRiskText, { color: badgeStyle.text }]}>
                              Level {session.highestUrgency}
                            </Text>
                          </View>
                        )}
                      </View>
                    </Pressable>

                    <Pressable
                      style={styles.deleteSessionBtn}
                      onPress={() => handleDeleteSession(session.id)}
                      accessibilityRole="button"
                      accessibilityLabel="Delete conversation"
                    >
                      <Text style={styles.deleteSessionText}>Delete</Text>
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>

            <Pressable style={styles.clearAllBtn} onPress={handleClearAllHistory}>
              <Text style={styles.clearAllBtnText}>Clear All Chat History (Quick Wipe)</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F8F7',
  },
  flexContainer: {
    flex: 1,
  },
  headerBanner: {
    backgroundColor: '#E0F2F1',
    borderBottomWidth: 1,
    borderBottomColor: '#80CBC4',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 2,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2E7D32',
    marginRight: 6,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#004D40',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#00695C',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  historyBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#00695C',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  historyBtnText: {
    color: '#004D40',
    fontSize: 11,
    fontWeight: 'bold',
  },
  resetBtn: {
    backgroundColor: '#247D78',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  resetBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  chatScroll: {
    flex: 1,
  },
  chatContent: {
    padding: 14,
    paddingBottom: 20,
  },
  messageWrapper: {
    marginBottom: 14,
    maxWidth: '88%',
  },
  userWrapper: {
    alignSelf: 'flex-end',
  },
  botWrapper: {
    alignSelf: 'flex-start',
  },
  bubble: {
    borderRadius: 14,
    padding: 12,
  },
  userBubble: {
    backgroundColor: '#247D78',
    borderBottomRightRadius: 4,
  },
  botBubble: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8E6',
    borderBottomLeftRadius: 4,
  },
  urgencyBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 6,
  },
  urgencyBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.4,
  },
  categoryTag: {
    fontSize: 11,
    fontWeight: '600',
    color: '#546E7A',
    marginBottom: 6,
  },
  messageText: {
    fontSize: 14,
    lineHeight: 20,
  },
  userText: {
    color: '#FFFFFF',
  },
  botText: {
    color: '#172A3A',
  },
  timestamp: {
    fontSize: 10,
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  userTime: {
    color: '#D0E5DF',
  },
  botTime: {
    color: '#8A9BA8',
  },
  actionCard: {
    backgroundColor: '#F0F7F5',
    borderColor: '#80CBC4',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  actionCardCritical: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FCA5A5',
  },
  actionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#004D40',
    marginBottom: 4,
  },
  actionTitleCritical: {
    color: '#991B1B',
  },
  actionDesc: {
    fontSize: 12,
    color: '#37474F',
    lineHeight: 16,
    marginBottom: 10,
  },
  primaryActionBtn: {
    backgroundColor: '#247D78',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  criticalActionBtn: {
    backgroundColor: '#DC2626',
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  secondaryActionBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryActionBtnText: {
    color: '#247D78',
    fontSize: 12,
    fontWeight: 'bold',
  },
  secondaryCallBtn: {
    backgroundColor: '#8B1E1E',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryCallBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  typingText: {
    fontSize: 12,
    color: '#546E7A',
    fontStyle: 'italic',
  },
  quickPromptsContainer: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F6F8F7',
    borderTopWidth: 1,
    borderTopColor: '#E2E8E6',
  },
  promptChip: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CFD8DC',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  promptChipText: {
    fontSize: 12,
    color: '#247D78',
    fontWeight: '500',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8E6',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F6F8F7',
    borderColor: '#CFD8DC',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 14,
    color: '#172A3A',
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: '#247D78',
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#B0BEC5',
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  historyModalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    maxHeight: '78%',
  },
  historyModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyModalTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#172A3A',
  },
  historyModalSubtitle: {
    fontSize: 12,
    color: '#546E7A',
    marginTop: 2,
  },
  closeModalBtn: {
    backgroundColor: '#F1F5F9',
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeModalBtnText: {
    fontSize: 15,
    color: '#334155',
    fontWeight: 'bold',
  },
  newChatBannerBtn: {
    backgroundColor: '#E0F2F1',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  newChatBannerBtnText: {
    color: '#004D40',
    fontSize: 13,
    fontWeight: 'bold',
  },
  historyListScroll: {
    maxHeight: 320,
    marginBottom: 12,
  },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  sessionRowActive: {
    backgroundColor: '#F0FDF9',
    borderColor: '#247D78',
  },
  sessionInfoArea: {
    flex: 1,
    paddingRight: 8,
  },
  sessionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  sessionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionDate: {
    fontSize: 11,
    color: '#64748B',
  },
  miniRiskPill: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  miniRiskText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  deleteSessionBtn: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  deleteSessionText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: 'bold',
  },
  clearAllBtn: {
    borderWidth: 1,
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  clearAllBtnText: {
    color: '#B91C1C',
    fontSize: 12,
    fontWeight: 'bold',
  },
});