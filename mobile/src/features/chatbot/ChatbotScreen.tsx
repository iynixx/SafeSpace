import React, { ComponentRef, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ChatMessage, TriageAssessment, UrgencyLevel } from './chatbotTypes';
import { evaluateDistressMessage } from './chatbotApi';

const QUICK_PROMPTS = [
  'Someone is following me back to hostel',
  'I am being cyberbullied in a group chat',
  'I feel very stressed and anxious lately',
  'Someone is threatening to hurt me now',
];

function createWelcomeMessage(): ChatMessage {
  return {
    id: `welcome-${Date.now()}`,
    sender: 'bot',
    text: 'Hello, I am your SafeSpace 24/7 First Responder. Everything you share here is confidential. Tell me what happened or how you are feeling, and I will assess the situation and guide you to the right support.',
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  };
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

  const [messages, setMessages] = useState<ChatMessage[]>([createWelcomeMessage()]);
  const [inputText, setInputText] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [engineMode, setEngineMode] = useState<'LIVE_AI' | 'LOCAL_FALLBACK'>('LOCAL_FALLBACK');

  const scrollToBottom = () => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleResetChat = () => {
    if (isAnalyzing) return;
    setMessages([createWelcomeMessage()]);
    setInputText('');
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
    const currentUserId = authService.getCurrentUser()?.userId || 'USR-STUDENT-01';

    setMessages((prev) => [...prev, userMsg]);
    if (!presetText) setInputText('');
    setIsAnalyzing(true);
    scrollToBottom();

    try {
      const { assessment, source } = await evaluateDistressMessage(trimmed, currentUserId);
      setEngineMode(source);

      const botMsg: ChatMessage = {
        id: `bot-${Date.now() + 1}`,
        sender: 'bot',
        text: assessment.botReply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        assessment,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'bot',
          text: 'I encountered an issue analyzing your message. If you are in danger, please tap SOS or dial 999 immediately.',
          timestamp: now,
        },
      ]);
    } finally {
      setIsAnalyzing(false);
      scrollToBottom();
    }
  };

  const handleActionPress = async (assessment: TriageAssessment) => {
    if (assessment.targetRoute) {
      router.push(assessment.targetRoute as any);
      return;
    }

    if (assessment.helplineNumber) {
      try {
        await Linking.openURL(`tel:${assessment.helplineNumber}`);
      } catch {
        Alert.alert('Helpline Number', `Please call ${assessment.helplineNumber} for support.`);
      }
    }
  };

  const handleDirectCall = async (phone: string) => {
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      Alert.alert('Emergency Dialer', `Please dial ${phone} on your phone.`);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        style={styles.flexContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Top Confidential Status Banner with Reset Button */}
        <View style={styles.headerBanner}>
          <View style={styles.headerRow}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <View style={styles.headerTopRow}>
                <View style={styles.statusDot} />
                <Text style={styles.headerTitle}>NLP Triage First Responder</Text>
              </View>
              <Text style={styles.headerSubtitle}>
                {engineMode === 'LIVE_AI'
                  ? '● Live AI Triage API Connected (Levels 1–5)'
                  : '● Local Triage Engine Ready • Offline Fallback Active'}
              </Text>
            </View>

            <Pressable
              style={[styles.resetBtn, isAnalyzing && { opacity: 0.5 }]}
              onPress={handleResetChat}
              disabled={isAnalyzing}
              accessibilityRole="button"
              accessibilityLabel="Reset chat conversation"
            >
              <Text style={styles.resetBtnText}>↺ New Chat</Text>
            </Pressable>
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
                  {/* Urgency Score Header inside Bot Reply */}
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
                {!isUser && msg.assessment && (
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

                    {/* Secondary Quick-Switch Buttons for Moderate/High Risk */}
                    {msg.assessment.urgencyLevel === 3 && (
                      <Pressable
                        style={styles.secondaryActionBtn}
                        onPress={() => router.push('/reports' as any)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.secondaryActionBtnText}>
                          📋 Or File Formal Incident Report
                        </Text>
                      </Pressable>
                    )}

                    {msg.assessment.urgencyLevel === 5 && msg.assessment.helplineNumber && (
                      <Pressable
                        style={styles.secondaryCallBtn}
                        onPress={() => void handleDirectCall(msg.assessment!.helplineNumber!)}
                        accessibilityRole="button"
                      >
                        <Text style={styles.secondaryCallBtnText}>📞 Dial 999 Immediately</Text>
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
            placeholder="Describe what happened safely..."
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
    paddingHorizontal: 16,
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
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#004D40',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#00695C',
  },
  resetBtn: {
    backgroundColor: '#FFFFFF',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resetBtnText: {
    color: '#247D78',
    fontSize: 12,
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
});