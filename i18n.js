/**
 * JarvisI18n: Centralized UI localization ('ja' 100% Japanese default vs 'bilingual' JP+FR).
 * Pedagogical content (Jarvis replies, live speech transcripts, learned French vocabulary)
 * is intentionally never translated.
 */
(function (global) {
  'use strict';

  const SETTINGS_KEY = 'furansugo_jarvis_settings_v1';

  const DICT = {
    // Page & Header
    page_title: {
      ja: 'Jarvis — 専属フランス語AIチューター',
      bilingual: 'Jarvis Français — Professeur Personnel / 専属フランス語AI講師'
    },
    header_subtitle: {
      ja: 'あなたの専属フランス語チューター',
      bilingual: 'あなたの専属フランス語チューター'
    },
    aria_ui_lang: {
      ja: '表示言語の切り替え',
      bilingual: 'Langue de l’interface / 表示言語'
    },
    header_level_title: {
      ja: '現在の学習レベル',
      bilingual: 'Niveau actif / 学習レベル'
    },
    header_usage_title: {
      ja: '今月の利用状況と推定コスト',
      bilingual: 'Consommation & coût estimé / 利用状況・推定コスト'
    },
    auth_login: {
      ja: 'ログイン',
      bilingual: 'Connexion / ログイン'
    },
    auth_logout: {
      ja: 'ログアウト',
      bilingual: 'Déconnexion / ログアウト'
    },
    auth_account_fallback: {
      ja: 'アカウント',
      bilingual: 'Compte'
    },
    sync_title: {
      ja: 'クラウド同期ステータス',
      bilingual: 'État de synchronisation cloud / クラウド同期状態'
    },
    sync_synced: {
      ja: '☁️ 同期済み',
      bilingual: '☁️ Synchronisé'
    },
    sync_syncing: {
      ja: '⏳ 同期中…',
      bilingual: '⏳ Sync...'
    },
    sync_error: {
      ja: '⚠️ ローカル保存中',
      bilingual: '⚠️ Sync locale'
    },
    settings_btn: {
      ja: '設定',
      bilingual: 'Paramètres'
    },
    settings_btn_aria: {
      ja: '設定を開く',
      bilingual: 'Paramètres / 設定'
    },

    // Environment / API Key Banner
    env_file_warning: {
      ja: 'file:// で開かれています — Jarvis Live（AudioWorkletとマイク）の利用にはHTTPサーバー（localhost または GitHub Pages）が必要です。',
      bilingual: 'Page ouverte via file:// — Jarvis Live (AudioWorklet & micro) nécessite un serveur HTTP (localhost ou GitHub Pages).'
    },
    env_no_key_warning: {
      ja: 'Google Gemini APIキーが未設定です。「設定する」をクリックして入力してください。',
      bilingual: 'Aucune clé API Google Gemini configurée. Cliquez sur « Configurer » pour démarrer. / Gemini APIキーを設定してください。'
    },
    env_configure_btn: {
      ja: '設定する',
      bilingual: 'Configurer / 設定する'
    },

    // Placement Test Banners, Card & Results
    placement_aria: {
      ja: 'レベル診断テスト',
      bilingual: 'Test de niveau / レベル診断テスト'
    },
    placement_title_new: {
      ja: '🎯 Jarvisとフランス語レベル診断テスト（約3分）',
      bilingual: '🎯 Évaluez votre niveau de français avec Jarvis (3 min) / フランス語レベル診断テスト'
    },
    placement_sub_new: {
      ja: '緊張せずに5〜6回の会話をするだけで、あなた専用の学習プランを作成します。',
      bilingual: 'Un court échange guidé et bienveillant en japonais/français pour créer votre programme sur mesure. / 緊張せずに5〜6回のやり取りであなた専用の学習プランを作ります。'
    },
    placement_title_retake: {
      ja: '🎉 1ヶ月が経ちました！レベル診断テストで成長を確認しましょう',
      bilingual: '🎉 1 mois s’est écoulé ! Repassez le test pour mesurer vos progrès / 1ヶ月経ちました！レベル診断で成長を確認しましょう'
    },
    placement_sub_retake: {
      ja: '前回の診断から身についた力をJarvisと一緒にチェックしましょう。',
      bilingual: 'Voyez tout ce que vous avez acquis depuis votre dernier test avec Jarvis. / 前回の診断からの成長をJarvisと一緒に確認しましょう。'
    },
    placement_start_live: {
      ja: '🎙️ 音声で診断テストを受ける（Live）',
      bilingual: '🎙️ Passer le test oral (Live)'
    },
    placement_start_eco: {
      ja: '💬 エコモードで診断テストを受ける',
      bilingual: '💬 Passer le test (Mode Éco)'
    },
    placement_start_live_compact: {
      ja: '🎙️ 音声テスト (Live)',
      bilingual: '🎙️ Test oral (Live)'
    },
    placement_start_eco_compact: {
      ja: '💬 エコテスト',
      bilingual: '💬 Test Mode Éco'
    },
    placement_dismiss: {
      ja: '後でやる',
      bilingual: 'Plus tard / 後でやる'
    },
    placement_active_badge: {
      ja: '🎯 レベル診断テスト実施中',
      bilingual: '🎯 Test de niveau en cours / レベル診断中'
    },
    placement_scenario_label: {
      ja: 'シナリオ {num}：{title}',
      bilingual: 'Scénario {num} : {title}'
    },
    turns_count: {
      ja: '{n} 回のやり取り',
      bilingual: '{n} échanges'
    },
    placement_finish_btn: {
      ja: '✅ 診断を終了して結果を見る',
      bilingual: '✅ Terminer le test et voir mon bilan / 診断結果を見る'
    },
    placement_cancel_btn: {
      ja: '✕ 中止',
      bilingual: '✕ Annuler / 中止'
    },
    placement_cooldown_btn: {
      ja: '⏳ あと{days}日で再受験可能',
      bilingual: '⏳ Prochain test disponible dans {dayLabel} / あと{days}日で再受験可能'
    },
    placement_settings_due: {
      ja: '再診断が利用可能です（前回から30日経過）',
      bilingual: 'Disponible pour réévaluation (30 jours écoulés) / 再診断が可能です'
    },
    placement_settings_never: {
      ja: 'まだ受験していません',
      bilingual: 'Non encore effectué / 未受験'
    },
    placement_settings_cooldown: {
      ja: '前回の診断から間もないため、あと{days}日で再受験できます',
      bilingual: 'Dernier test récent — prochain disponible dans {dayLabel} / あと{days}日で再受験可能'
    },
    placement_never_taken_html: {
      ja: 'まだレベル診断を受けていません（現在の初期設定：<strong>{level}</strong>）。約3分の会話でCECRLレベルと専用学習プランを作成できます。',
      bilingual: 'Vous n’avez pas encore passé le test de niveau initial (niveau actuel par défaut : <strong>{level}</strong>). Passez-le en 3 minutes pour obtenir votre bilan CECRL et un plan sur mesure !<br><span class="ja-muted">まだレベル診断を受けていません（現在の初期設定：{level}）。約3分の会話でCECRLレベルと専用プランを作成できます。</span>'
    },
    placement_strengths: {
      ja: '良い点・強み',
      bilingual: 'Points forts / 良い点'
    },
    placement_priorities: {
      ja: '優先的に取り組む課題',
      bilingual: 'Besoins prioritaires / 優先課題'
    },
    placement_plan_title: {
      ja: 'あなた専用の学習プラン',
      bilingual: 'Feuille de route sur mesure / あなた専用の学習プラン'
    },
    placement_plan_modal_title: {
      ja: 'あなた専用の学習ロードマップ',
      bilingual: 'Feuille de route personnalisée / 学習ロードマップ'
    },
    placement_history_title: {
      ja: '診断履歴',
      bilingual: 'Historique des tests de niveau / 診断履歴'
    },
    placement_loading_title: {
      ja: 'Jarvisがレベルを分析し、専用プランを作成しています…',
      bilingual: 'Jarvis analyse votre niveau et crée votre plan sur mesure…'
    },
    placement_loading_sub: {
      ja: 'しばらくお待ちください…',
      bilingual: 'レベル診断結果と専用学習プランを作成しています…'
    },
    placement_err_title: {
      ja: '診断結果を分析できませんでした：{msg}',
      bilingual: 'Impossible d’analyser le test : {msg}'
    },
    placement_err_keep: {
      ja: '会話データは保持されています。失われずに再試行できます。',
      bilingual: 'Vos échanges sont conservés. Vous pouvez réessayer sans rien perdre.<br><span class="ja-muted">会話データは保持されています。再試行できます。</span>'
    },
    placement_detected_level: {
      ja: '判定レベル：{label}',
      bilingual: 'Niveau détecté : {label}'
    },
    placement_loaded_5_sugg: {
      ja: '{level}レベルに合わせた5つの学習テーマを読み込みました！',
      bilingual: '5 nouvelles suggestions adaptées au niveau {level} ont été chargées !'
    },
    placement_start_practice: {
      ja: '練習を始める',
      bilingual: 'Commencer à pratiquer / 練習を始める'
    },
    placement_mode_live: {
      ja: 'Live',
      bilingual: 'Live'
    },
    placement_mode_eco: {
      ja: 'エコ',
      bilingual: 'Éco'
    },
    placement_eco_start_title: {
      ja: '🎯 レベル診断テスト実施中',
      bilingual: '🎯 Test de niveau en cours / レベル診断中'
    },
    placement_modal_title_html: {
      ja: '🎯 レベル診断の結果',
      bilingual: '🎯 Résultat du test de niveau <span class="ja-sub">レベル診断結果</span>'
    },
    toast_placement_cooldown: {
      ja: '次回の診断テストはあと{days}日後に受けられます。',
      bilingual: 'Prochain test disponible dans {days} jours.'
    },
    toast_placement_cancelled: {
      ja: 'レベル診断テストを中止しました。',
      bilingual: 'Test de niveau annulé.'
    },
    toast_placement_min_turn: {
      ja: '診断を完了する前に、少なくとも1回は会話してください。',
      bilingual: 'Répondez au moins à une question avant de terminer le test.'
    },
    toast_placement_done: {
      ja: '判定レベル：{level}！学習プランを更新しました。',
      bilingual: 'Niveau évalué : {level} ! Programme mis à jour.'
    },

    // Tabs
    tab_nav_aria: {
      ja: '学習モード',
      bilingual: 'Modes d\'apprentissage'
    },
    tab_live_main: {
      ja: 'Jarvis Live',
      bilingual: 'Jarvis Live'
    },
    tab_live_sub: {
      ja: 'リアルタイム発音会話',
      bilingual: 'リアルタイム発音会話'
    },
    tab_eco_main: {
      ja: 'エコモード',
      bilingual: 'Mode Économique'
    },
    tab_eco_sub: {
      ja: '無制限練習',
      bilingual: 'エコモード (無制限練習)'
    },
    tab_progress_main: {
      ja: '学習の記録',
      bilingual: 'Ma Progression'
    },
    tab_progress_sub: {
      ja: '単語帳・進捗',
      bilingual: '学習の記録・単語帳'
    },

    // Jarvis Live
    live_status_idle: {
      ja: '準備完了',
      bilingual: 'Prêt à démarrer / 準備完了'
    },
    live_status_connecting: {
      ja: '接続中…',
      bilingual: 'Connexion en cours… / 接続中…'
    },
    live_status_listening: {
      ja: '聞き取り中',
      bilingual: 'À l’écoute / 聞き取り中'
    },
    live_status_speaking: {
      ja: 'Jarvis 発話中',
      bilingual: 'Jarvis parle / 発話中'
    },
    live_status_error: {
      ja: '接続エラー',
      bilingual: 'Erreur de connexion / 接続エラー'
    },
    orb_main_idle: {
      ja: 'JARVIS',
      bilingual: 'JARVIS'
    },
    orb_sub_idle: {
      ja: '待機中',
      bilingual: '待機中'
    },
    orb_main_connecting: {
      ja: '接続中',
      bilingual: 'CONNEXION'
    },
    orb_sub_connecting: {
      ja: '',
      bilingual: '接続中'
    },
    orb_main_listening: {
      ja: '聞き取り中',
      bilingual: 'ÉCOUTE'
    },
    orb_sub_listening: {
      ja: '',
      bilingual: '聞いています'
    },
    orb_main_speaking: {
      ja: 'JARVIS',
      bilingual: 'JARVIS'
    },
    orb_sub_speaking: {
      ja: '発話中',
      bilingual: '話しています'
    },
    orb_main_error: {
      ja: 'エラー',
      bilingual: 'ERREUR'
    },
    orb_sub_error: {
      ja: '',
      bilingual: 'エラー'
    },
    timer_title: {
      ja: 'レッスン時間',
      bilingual: 'Durée de la séance / セッション時間'
    },
    live_hint_html: {
      ja: 'フランス語で話しかけるか、日本語で質問してください。発音を聞き取りリアルタイムでアドバイスします。',
      bilingual: 'Parlez en français ou posez des questions en japonais. Jarvis écoute votre prononciation et vous guide en direct.<br><span class="ja-muted">フランス語で話しかけるか、日本語で質問してください。発音を聞き取りリアルタイムでアドバイスします。</span>'
    },
    live_start_main: {
      ja: 'ライブ会話を開始',
      bilingual: 'Démarrer Jarvis Live'
    },
    live_start_sub: {
      ja: '',
      bilingual: 'ライブ会話を開始'
    },
    live_stop_main: {
      ja: 'ライブを停止',
      bilingual: 'Arrêter Live'
    },
    live_stop_sub: {
      ja: '',
      bilingual: 'ライブを停止'
    },
    live_mute_main: {
      ja: 'マイクをミュート',
      bilingual: 'Couper le micro'
    },
    live_mute_sub: {
      ja: '',
      bilingual: 'ミュート'
    },
    live_unmute_main: {
      ja: 'ミュート解除',
      bilingual: 'Réactiver micro'
    },
    live_unmute_sub: {
      ja: '',
      bilingual: 'ミュート解除'
    },
    live_finish_main: {
      ja: '終了して記録を保存',
      bilingual: 'Terminer et sauvegarder'
    },
    live_finish_sub: {
      ja: '',
      bilingual: '終了して記録を保存'
    },
    sugg_title_html: {
      ja: '✨ おすすめテーマ',
      bilingual: '✨ Idées de cours'
    },
    sugg_omakase_html: {
      ja: '🎲 おまかせ',
      bilingual: '🎲 おまかせ <span class="ja-inline">Jarvis choisit</span>'
    },
    sugg_omakase_title: {
      ja: 'Jarvisにテーマをおまかせする',
      bilingual: 'Laisser Jarvis choisir un thème adapté / Jarvisにおまかせ'
    },
    sugg_refresh_html: {
      ja: '🔄 他のテーマ',
      bilingual: '🔄 Autres idées <span class="ja-inline">他のテーマ</span>'
    },
    sugg_loading_btn: {
      ja: '⏳ 読み込み中…',
      bilingual: '⏳ Chargement…'
    },
    sugg_loading: {
      ja: 'おすすめテーマを読み込み中…',
      bilingual: 'Chargement des suggestions…'
    },
    live_subtitles_title_html: {
      ja: 'ライブ字幕',
      bilingual: 'Sous-titres en direct <span class="ja-sub">ライブ字幕</span>'
    },
    live_subtitles_empty_html: {
      ja: '会話のリアルタイム字幕がここに表示されます。',
      bilingual: 'Les sous-titres en français et japonais s\'afficheront ici en temps réel.<br><span class="ja-muted">会話のリアルタイム字幕がここに表示されます。</span>'
    },
    sender_you: {
      ja: 'あなた',
      bilingual: 'Vous / あなた'
    },
    live_text_placeholder: {
      ja: 'セッション中にテキストで送信することもできます…',
      bilingual: 'Ou envoyez un message écrit pendant la session… / テキストで送信…'
    },
    send_btn: {
      ja: '送信',
      bilingual: 'Envoyer / 送信'
    },
    toast_live_connected: {
      ja: 'Jarvis Liveに接続しました！いつでも話しかけてください。',
      bilingual: 'Jarvis Live connecté ! Parlez quand vous voulez.'
    },
    toast_live_failed: {
      ja: 'Jarvis Liveへの接続に失敗しました。',
      bilingual: 'Échec de connexion à Jarvis Live.'
    },
    toast_omakase_started: {
      ja: '🎲 おまかせテーマを開始します！',
      bilingual: '🎲 Jarvis choisit le thème ! / おまかせテーマを開始'
    },
    toast_theme_injected: {
      ja: 'テーマを開始しました：{title}',
      bilingual: 'Thème injecté : {title}'
    },

    // Mode Économique
    eco_mic_lang_aria: {
      ja: '音声認識の言語',
      bilingual: 'Langue du micro / 音声認識言語'
    },
    eco_lang_fr: {
      ja: '🇫🇷 仏語',
      bilingual: '🇫🇷 FR'
    },
    eco_lang_ja: {
      ja: '🇯🇵 日本語',
      bilingual: '🇯🇵 JA'
    },
    eco_tts_aria: {
      ja: '読み上げ音声エンジン',
      bilingual: 'Moteur vocal / 音声エンジン'
    },
    eco_tts_lite: {
      ja: '🎙️ Jarvis音声 (Gemini TTS)',
      bilingual: '🎙️ Voix Jarvis (Gemini TTS)'
    },
    eco_tts_hd: {
      ja: '✨ Jarvis HD音声 (Gemini TTS)',
      bilingual: '✨ Voix Jarvis HD (Gemini TTS)'
    },
    eco_tts_browser: {
      ja: '💻 ブラウザ音声 (無料)',
      bilingual: '💻 Voix Navigateur (0 €)'
    },
    eco_autospeak_on: {
      ja: '自動読み上げ：ON',
      bilingual: 'Lecture auto : ON'
    },
    eco_autospeak_off: {
      ja: '自動読み上げ：OFF',
      bilingual: 'Lecture auto : OFF'
    },
    eco_mute_title: {
      ja: '音声のミュート切り替え',
      bilingual: 'Couper ou réactiver le son / ミュート切替'
    },
    eco_mute_on: {
      ja: 'ミュート中',
      bilingual: 'Muet'
    },
    eco_mute_off: {
      ja: '音声オン',
      bilingual: 'Son actif'
    },
    eco_speed_label: {
      ja: '速度：{rate}x',
      bilingual: 'Vitesse : {rate}x'
    },
    eco_finish_btn: {
      ja: '終了して保存',
      bilingual: 'Terminer et sauvegarder / 終了して保存'
    },
    eco_welcome_title: {
      ja: 'エコモードへようこそ 💬',
      bilingual: 'Bienvenue dans le Mode Économique 💬'
    },
    eco_welcome_body_html: {
      ja: '自然な<strong>Jarvis音声（Gemini TTS）</strong>または<strong>ブラウザ音声（無料）</strong>を使って、時間を気にせず何度でも練習できます。学習記憶はLiveモードと共有されます。',
      bilingual: 'Pratiquez librement pendant des heures avec la voix naturelle <strong>Jarvis (Gemini TTS)</strong> ou la <strong>voix du navigateur (0 €)</strong>, tout en gardant la même mémoire à long terme que Jarvis Live.<br><span class="ja-muted">自然なJarvis音声（Gemini TTS）またはブラウザ音声（無料）を使って、時間を気にせず何度でも練習できます。学習記憶はLiveモードと共有されます。</span>'
    },
    eco_welcome_back_title: {
      ja: '次のレッスンの準備ができました 💬',
      bilingual: 'Nouvelle séance prête 💬'
    },
    eco_welcome_back_body_html: {
      ja: '前回の記録はJarvisに保存されました。上の5つのテーマを選ぶか、自由にメッセージを送って練習しましょう！',
      bilingual: 'La séance précédente a été mémorisée par Jarvis. Choisissez une des 5 idées de cours ci-dessus ou écrivez librement !<br><span class="ja-muted">前回の記録はJarvisに保存されました。上のテーマを選ぶか、自由にメッセージを送って練習しましょう！</span>'
    },
    eco_mic_title: {
      ja: 'マイクで音声入力',
      bilingual: 'Dicter au micro / マイク入力'
    },
    eco_mic_idle: {
      ja: '話す',
      bilingual: 'Parler'
    },
    eco_mic_listening: {
      ja: '聞き取り中…',
      bilingual: 'Écoute…'
    },
    eco_input_placeholder: {
      ja: 'フランス語または日本語で入力・音声入力…',
      bilingual: 'Écrivez ou parlez en français / フランス語または日本語で入力…'
    },
    eco_typing: {
      ja: 'Jarvisが考えています…',
      bilingual: 'Jarvis réfléchit… / 入力中…'
    },
    eco_btn_listen: {
      ja: '▶️ 聴く',
      bilingual: '▶️ Écouter'
    },
    eco_btn_generating: {
      ja: '⏳ 音声生成中…',
      bilingual: '⏳ Génération...'
    },
    eco_btn_pause: {
      ja: '⏸️ 一時停止',
      bilingual: '⏸️ Pause'
    },
    eco_btn_resume: {
      ja: '▶️ 再開',
      bilingual: '▶️ Reprendre'
    },
    eco_btn_stop: {
      ja: '⏹️ 停止',
      bilingual: '⏹️ Stop'
    },
    toast_eco_no_speech: {
      ja: 'このブラウザはWeb Speech API音声認識に対応していません（ChromeまたはEdgeをお試しください）。',
      bilingual: 'La reconnaissance vocale Web Speech API n’est pas supportée sur ce navigateur (essayez Chrome ou Edge).'
    },
    toast_eco_mic_err: {
      ja: 'マイクエラー（{err}）— ブラウザのマイク権限をご確認ください。',
      bilingual: 'Micro ({err}) — vérifiez les permissions du navigateur.'
    },
    toast_eco_no_key_tts: {
      ja: 'APIキー未設定のため、ブラウザ音声で読み上げます。',
      bilingual: 'Clé API manquante — lecture avec la voix du navigateur.'
    },
    toast_eco_audio_fallback: {
      ja: '音声再生エラーのため、ブラウザ音声に切り替えました。',
      bilingual: 'Erreur de lecture audio — bascule sur la voix du navigateur.'
    },
    toast_eco_tts_fallback: {
      ja: 'Jarvis音声が利用できないため、ブラウザ音声に切り替えました。',
      bilingual: 'Voix Jarvis indisponible — bascule sur la voix du navigateur.'
    },
    toast_eco_reply_err: {
      ja: 'エコモードの応答中にエラーが発生しました。',
      bilingual: 'Erreur lors de la réponse en Mode Économique.'
    },
    toast_eco_empty_reply: {
      ja: 'モデルから空の応答が返されました。',
      bilingual: 'Réponse vide reçue du modèle.'
    },

    // Progression Dashboard
    kpi_total_time_html: {
      ja: '累計学習時間',
      bilingual: 'Temps total pratiqué <span class="ja-sub">累計学習時間</span>'
    },
    kpi_sessions_html: {
      ja: '完了レッスン数',
      bilingual: 'Séances terminées <span class="ja-sub">完了レッスン数</span>'
    },
    kpi_vocab_html: {
      ja: '習得単語・表現',
      bilingual: 'Vocabulaire appris <span class="ja-sub">習得単語・表現</span>'
    },
    kpi_level_html: {
      ja: '現在のレベル',
      bilingual: 'Niveau actuel <span class="ja-sub">現在のレベル</span>'
    },
    next_sugg_title_html: {
      ja: '次回のレッスン提案',
      bilingual: 'Prochaine étape conseillée <span class="ja-sub">次回のレッスン提案</span>'
    },
    next_sugg_empty: {
      ja: '最初のレッスンを終えて保存すると、次回のおすすめが表示されます。',
      bilingual: 'Terminez votre première séance pour recevoir une recommandation personnalisée ! / 最初のレッスンを終えると、次回のおすすめが表示されます。'
    },
    compact_profile_btn: {
      ja: 'Jarvisの記憶プロフィール',
      bilingual: 'Mémoire Jarvis / 記憶プロフィール'
    },
    compact_profile_empty: {
      ja: '最初のレッスンを保存すると、記憶プロフィールが自動的に作成されます。',
      bilingual: 'Le profil mémoire compact se construira automatiquement après votre première séance sauvegardée.'
    },
    vocab_title_html: {
      ja: '覚えた単語・フレーズ',
      bilingual: 'Vocabulaire appris <span class="ja-sub">覚えた単語・フレーズ</span>'
    },
    vocab_search_placeholder: {
      ja: '単語を検索…',
      bilingual: 'Rechercher… / 検索'
    },
    vocab_search_aria: {
      ja: '単語帳を検索',
      bilingual: 'Rechercher dans le vocabulaire'
    },
    vocab_empty_html: {
      ja: 'まだ単語が登録されていません。',
      bilingual: 'Aucun mot enregistré pour le moment.<br><span class="ja-muted">まだ単語が登録されていません。</span>'
    },
    vocab_listen_title: {
      ja: '発音を聴く',
      bilingual: 'Écouter'
    },
    delete_title: {
      ja: '削除',
      bilingual: 'Supprimer'
    },
    focus_title_html: {
      ja: '発音・文法の課題',
      bilingual: 'Points à travailler <span class="ja-sub">発音・文法の課題</span>'
    },
    focus_empty_html: {
      ja: '発音・文法のアドバイスがここに表示されます。',
      bilingual: 'Les points de prononciation et de grammaire apparaîtront ici.<br><span class="ja-muted">発音・文法のアドバイスがここに表示されます。</span>'
    },
    tag_grammar: {
      ja: '文法',
      bilingual: 'Grammaire / 文法'
    },
    tag_pronunciation: {
      ja: '発音',
      bilingual: 'Prononciation / 発音'
    },
    focus_mastered: {
      ja: '✅ 習得済み',
      bilingual: '✅ Maîtrisé / 習得済み'
    },
    focus_todo: {
      ja: '⬜ 要練習',
      bilingual: '⬜ À travailler'
    },
    placement_card_title_html: {
      ja: '🎯 レベル診断と学習プラン',
      bilingual: '🎯 Test de niveau & Plan d\'apprentissage <span class="ja-sub">レベル診断と学習プラン</span>'
    },
    usage_card_title_html: {
      ja: '今月の利用状況・推定コスト',
      bilingual: 'Consommation & Coût estimé <span class="ja-sub">今月の利用状況・推定コスト</span>'
    },
    usage_billing_btn: {
      ja: '⚙️ 課金設定',
      bilingual: '⚙️ Facturation / 課金設定'
    },
    sessions_title_html: {
      ja: '過去のレッスン履歴',
      bilingual: 'Historique des séances <span class="ja-sub">過去のレッスン履歴</span>'
    },
    sessions_empty_html: {
      ja: 'レッスン履歴はまだありません。',
      bilingual: 'Aucune séance archivée pour le moment.<br><span class="ja-muted">レッスン履歴はまだありません。</span>'
    },
    date_unknown: {
      ja: '日時不明',
      bilingual: 'Date inconnue'
    },
    mode_badge_live: {
      ja: '🎙️ Jarvis Live',
      bilingual: '🎙️ Jarvis Live'
    },
    mode_badge_eco: {
      ja: '💬 エコモード',
      bilingual: '💬 Mode Économique'
    },
    time_h_m: {
      ja: '{h}時間{m}分',
      bilingual: '{h}h {m}min'
    },
    time_m: {
      ja: '{m}分',
      bilingual: '{m} min'
    },
    time_s: {
      ja: '{s}秒',
      bilingual: '{s} s'
    },

    // Usage & Cost Modal
    usage_modal_title_html: {
      ja: '💶 利用状況と推定コスト',
      bilingual: '💶 Consommation & Coût estimé <span class="ja-sub">利用状況・推定コスト</span>'
    },
    usage_billing_modal_btn: {
      ja: '⚙️ 課金設定を開く',
      bilingual: '⚙️ Paramètres de facturation / 課金設定'
    },
    close_btn: {
      ja: '閉じる',
      bilingual: 'Fermer / 閉じる'
    },
    close_aria: {
      ja: '閉じる',
      bilingual: 'Fermer'
    },
    usage_mode_free: {
      ja: '無料枠 (Free Tier — 0 €)',
      bilingual: 'Mode Gratuit (Free Tier — 0 €) / 無料枠'
    },
    usage_mode_paid: {
      ja: '有料プラン / Google AI Proクレジット',
      bilingual: 'Mode Payant / Crédits Google AI Pro / 有料・クレジット'
    },
    usage_badge_free: {
      ja: '🆓 本日 {n}回',
      bilingual: '🆓 {n} req/j'
    },
    usage_badge_free_title: {
      ja: '無料枠 (0,00 €) · 本日 {n}回 · クリックで詳細',
      bilingual: 'Mode Gratuit (0,00 €) · {n} requête(s) aujourd\'hui · Cliquez pour le détail'
    },
    usage_badge_paid_title: {
      ja: '今月の総額：{gross} · 残クレジット：{rem} · クリックで詳細',
      bilingual: 'Brut ce mois : {gross} · Crédit restant : {rem} · Cliquez pour le détail'
    },
    usage_stat_cost: {
      ja: '推定費用',
      bilingual: 'Coût estimé / 推定費用'
    },
    usage_stat_free_sub: {
      ja: '無料プラン適用中',
      bilingual: 'Free Tier actif'
    },
    usage_stat_today: {
      ja: '本日のリクエスト数',
      bilingual: 'Requêtes aujourd\'hui / 本日の回数'
    },
    usage_stat_today_val: {
      ja: '{n} 回',
      bilingual: '{n} req/j'
    },
    usage_stat_daily_reset: {
      ja: '毎日0時にリセット',
      bilingual: 'Remise à zéro quotidienne'
    },
    usage_stat_month_req: {
      ja: '今月のリクエスト ({month})',
      bilingual: 'Requêtes ce mois ({month})'
    },
    usage_stat_month_req_val: {
      ja: '{n} 回',
      bilingual: '{n} req'
    },
    usage_stat_gross_sub: {
      ja: '換算総額：{gross}',
      bilingual: 'Total brut : {gross}'
    },
    usage_stat_gross: {
      ja: '今月の利用総額（推定）',
      bilingual: 'Coût brut estimé / 総推定額'
    },
    usage_stat_credit_rem: {
      ja: '残りのAI Proクレジット',
      bilingual: 'Crédit Google AI Pro restant / 残クレジット'
    },
    usage_stat_credit_of: {
      ja: '月間 {usd} ≈ {eur} 中',
      bilingual: 'sur {usd} ≈ {eur} / mois'
    },
    usage_stat_net: {
      ja: '実質請求見込み額',
      bilingual: 'Coût réel estimé à payer / 実質請求見込'
    },
    usage_stat_over_credit: {
      ja: 'クレジット超過分 {usd}',
      bilingual: '{usd} au-delà du crédit'
    },
    usage_stat_under_credit: {
      ja: 'クレジット内（請求 0,00 €）',
      bilingual: '0,00 € sous le crédit mensuel'
    },
    usage_credit_bar_label: {
      ja: '月間クレジット消化率',
      bilingual: 'Utilisation du crédit mensuel / クレジット消化率'
    },
    usage_meta_bar_html: {
      ja: '対象月：<strong>{month}</strong> · 本日：<strong>{today} 回</strong>',
      bilingual: 'Mois : <strong>{month}</strong> · Aujourd\'hui : <strong>{today} req</strong>'
    },
    usage_col_mode: {
      ja: '機能・モード',
      bilingual: 'Mode / 機能'
    },
    usage_col_req: {
      ja: '回数',
      bilingual: 'Req'
    },
    usage_col_in: {
      ja: '入力トークン',
      bilingual: 'Tokens entrée'
    },
    usage_col_out: {
      ja: '出力トークン',
      bilingual: 'Tokens sortie'
    },
    usage_col_gross: {
      ja: '推定額',
      bilingual: 'Coût brut'
    },
    usage_row_live: {
      ja: '🎙️ Jarvis Live',
      bilingual: '🎙️ Jarvis Live'
    },
    usage_row_eco: {
      ja: '💬 エコモード',
      bilingual: '💬 Mode Économique'
    },
    usage_row_tts: {
      ja: '🔊 読み上げ音声 (TTS)',
      bilingual: '🔊 Voix TTS'
    },
    usage_row_memory: {
      ja: '🧠 記憶・要約生成',
      bilingual: '🧠 Mémoire'
    },
    usage_tok_pair: {
      ja: '{audio} 音声 / {txt} テキスト',
      bilingual: '{audio} audio / {txt} txt'
    },
    usage_est_turns: {
      ja: ' (うち {n}回 推定25 tok/s)',
      bilingual: ' (dont {n} tour(s) ~25 tok/s)'
    },
    usage_disclaimer_html: {
      ja: 'ℹ️ この端末でGeminiから返されたトークン数（<code>usageMetadata</code>）に基づくローカル推定値です。目安としてご利用ください（Google Cloudの公式請求額とは異なる場合があります）。',
      bilingual: 'ℹ️ Estimation locale basée sur les tokens renvoyés par Gemini (<code>usageMetadata</code>) sur cet appareil. Elle est purement indicative et ne remplace pas la facturation officielle Google Cloud.<br><span class="ja-muted">この端末でGeminiから返されたトークン数に基づくローカル推定値です（公式請求額とは異なる場合があります）。</span>'
    },

    // Settings Modal
    settings_modal_title_html: {
      ja: '⚙️ 設定とバックアップ',
      bilingual: '⚙️ Paramètres & Sauvegarde <span class="ja-sub">設定とバックアップ</span>'
    },
    label_api_key_html: {
      ja: 'Google Gemini APIキー',
      bilingual: 'Clé API Google Gemini <span class="ja-sub">Google Gemini APIキー</span>'
    },
    help_api_key_html: {
      ja: 'お使いのブラウザの <code>localStorage</code> にのみ保存されます（下のチェックがONの場合はご自身のプライベートアカウントにも同期されます）。',
      bilingual: 'Stockée uniquement dans le <code>localStorage</code> de votre navigateur (et sur votre compte privé si la case ci-dessous est cochée).<br><span class="ja-muted">ブラウザのlocalStorageに保存されます（下のチェックがONの場合はご自身のプライベートクラウドにも同期されます）。</span>'
    },
    label_sync_api_key_html: {
      ja: 'プライベートアカウントにGemini APIキーも同期する（スマホでの再入力が不要になります）',
      bilingual: 'Synchroniser aussi ma clé API Gemini sur mon compte privé (pratique pour ne pas la retaper sur téléphone)<br><span class="ja-muted">プライベートアカウントにGemini APIキーも同期する（スマホでの再入力が不要になります）</span>'
    },
    label_student_name_html: {
      ja: 'お名前',
      bilingual: 'Prénom de l\'élève <span class="ja-sub">お名前</span>'
    },
    placeholder_student_name: {
      ja: '例：ゆみ / Yumi',
      bilingual: 'Ex : Yumi / ゆみ'
    },
    label_level_html: {
      ja: 'フランス語レベル (CECRL)',
      bilingual: 'Niveau CECRL <span class="ja-sub">フランス語レベル</span>'
    },
    level_opt_A0: {
      ja: 'A0 · 入門（はじめて）',
      bilingual: 'A0 · Grand débutant / 入門'
    },
    level_opt_A1: {
      ja: 'A1 · 初級',
      bilingual: 'A1 · Débutant / 初級'
    },
    level_opt_A2: {
      ja: 'A2 · 初中級',
      bilingual: 'A2 · Élémentaire / 初中級'
    },
    level_opt_B1: {
      ja: 'B1 · 中級',
      bilingual: 'B1 · Intermédiaire / 中級'
    },
    level_opt_B2: {
      ja: 'B2 · 中上級',
      bilingual: 'B2 · Avancé / 中上級'
    },
    level_opt_C1: {
      ja: 'C1 · 上級',
      bilingual: 'C1 · Autonome / 上級'
    },
    settings_placement_title_html: {
      ja: '🎯 レベル診断テスト',
      bilingual: '🎯 Test de niveau guidé <span class="ja-sub">レベル診断テスト</span>'
    },
    label_voice_html: {
      ja: 'Jarvisの声（Live・TTS共通）',
      bilingual: 'Voix de Jarvis (Mode Live & TTS) <span class="ja-sub">Jarvisの声</span>'
    },
    label_eco_tts_html: {
      ja: 'エコモードの読み上げ音声',
      bilingual: 'Synthèse vocale du Mode Économique <span class="ja-sub">エコモードの読み上げ音声</span>'
    },
    opt_eco_tts_lite_detail: {
      ja: '🎙️ Jarvis音声 — Gemini TTS Lite（100万トークンあたり $0.50 / $6.00）',
      bilingual: '🎙️ Voix Jarvis — Gemini TTS Lite ($0.50 / $6.00 par 1M tokens)'
    },
    opt_eco_tts_hd_detail: {
      ja: '✨ Jarvis HD音声 — Gemini TTS（100万トークンあたり $0.50 / $9.00）',
      bilingual: '✨ Voix Jarvis HD — Gemini TTS ($0.50 / $9.00 par 1M tokens)'
    },
    opt_eco_tts_browser_detail: {
      ja: '💻 ブラウザ音声 — 無料（0 €）',
      bilingual: '💻 Voix Navigateur — Gratuit (0 €) / ブラウザ音声（無料）'
    },
    label_browser_voice_fr_html: {
      ja: 'ブラウザ音声（フランス語）',
      bilingual: 'Voix navigateur — Français <span class="ja-sub">ブラウザ音声 (仏語)</span>'
    },
    label_browser_voice_ja_html: {
      ja: 'ブラウザ音声（日本語）',
      bilingual: 'Voix navigateur — Japonais <span class="ja-sub">ブラウザ音声 (日本語)</span>'
    },
    browser_voice_auto_fr: {
      ja: '自動選択（最適なフランス語音声）',
      bilingual: 'Automatique (meilleure voix FR) / 自動選択'
    },
    browser_voice_auto_ja: {
      ja: '自動選択（最適な日本語音声）',
      bilingual: 'Automatique (meilleure voix JA) / 自動選択'
    },
    browser_voice_local: {
      ja: '端末内',
      bilingual: 'Local'
    },
    browser_voice_online: {
      ja: 'オンライン/高音質',
      bilingual: 'Online/Natural'
    },
    advanced_models_summary: {
      ja: 'モデル詳細設定（上級者向け）',
      bilingual: 'Options avancées des modèles / モデル詳細設定'
    },
    label_live_model: {
      ja: 'Liveモデル (WebSocket)',
      bilingual: 'Modèle Live (WebSocket)'
    },
    label_text_model: {
      ja: 'テキスト・要約モデル (REST)',
      bilingual: 'Modèle Texte & Bilan (REST)'
    },
    billing_section_title_html: {
      ja: '課金設定・コスト計測',
      bilingual: 'Facturation & Suivi des coûts <span class="ja-sub">課金設定・コスト計測</span>'
    },
    label_billing_mode_html: {
      ja: 'APIプラン種別',
      bilingual: 'Type de compte API <span class="ja-sub">APIプラン種別</span>'
    },
    opt_billing_paid: {
      ja: '有料プラン / Google AI Proクレジット',
      bilingual: 'Mode Payant / Crédits Google AI Pro / 有料・クレジット'
    },
    opt_billing_free: {
      ja: '無料枠 (Free Tier — 0 €)',
      bilingual: 'Mode Gratuit (Free Tier — 0 €) / 無料枠'
    },
    label_credit_usd_html: {
      ja: '月間無料クレジット (USD)',
      bilingual: 'Crédit mensuel offert (USD) <span class="ja-sub">月間無料クレジット</span>'
    },
    label_usd_eur_html: {
      ja: '為替レート (USD → EUR)',
      bilingual: 'Taux de change USD → EUR <span class="ja-sub">為替レート</span>'
    },
    btn_reset_usage: {
      ja: '🔄 今月のカウンターをリセット',
      bilingual: '🔄 Réinitialiser le compteur du mois / 今月のカウンターをリセット'
    },
    backup_section_title_html: {
      ja: 'データのエクスポート・インポート',
      bilingual: 'Transfert & Sauvegarde <span class="ja-sub">データのエクスポート・インポート</span>'
    },
    help_backup_html: {
      ja: '別の端末へ学習記録を移行できます。安全のため、<code>.json</code> ファイルにAPIキーは一切含まれません。',
      bilingual: 'Exportez votre progression pour la transférer vers un autre appareil. Par sécurité, la clé API n\'est jamais incluse dans le fichier <code>.json</code>.<br><span class="ja-muted">安全のため、JSONファイルにAPIキーは含まれません。</span>'
    },
    btn_export_json_html: {
      ja: '📤 学習記録を書き出す (.json)',
      bilingual: '📤 Exporter ma progression (.json) <span class="ja-inline">書き出し</span>'
    },
    btn_import_json_html: {
      ja: '📥 学習記録を読み込む (.json)',
      bilingual: '📥 Importer une progression (.json) <span class="ja-inline">読み込み</span>'
    },
    cancel_btn: {
      ja: 'キャンセル',
      bilingual: 'Annuler / キャンセル'
    },
    save_btn: {
      ja: '保存する',
      bilingual: 'Enregistrer / 保存する'
    },

    // Session Summary Modal
    summary_modal_title_html: {
      ja: '✨ レッスンの振り返り',
      bilingual: '✨ Bilan de la séance <span class="ja-sub">レッスン振り返り</span>'
    },
    summary_loading_title: {
      ja: 'Jarvisがレッスンの要約を作成しています…',
      bilingual: 'Jarvis prépare votre bilan personnalisé…'
    },
    summary_loading_sub: {
      ja: '単語リストと次回のアドバイスをまとめています…',
      bilingual: 'レッスンの要約と単語リストを作成しています…'
    },
    summary_err_title: {
      ja: '振り返りを作成できませんでした：{msg}',
      bilingual: 'Impossible de générer le bilan : {msg}'
    },
    summary_err_keep: {
      ja: '会話データは保持されています。そのまま再試行できます。',
      bilingual: 'Votre transcription est toujours conservée. Vous pouvez réessayer sans rien perdre.<br><span class="ja-muted">会話データは保持されています。再試行できます。</span>'
    },
    retry_btn: {
      ja: '再試行',
      bilingual: 'Réessayer / 再試行'
    },
    summary_sec_overview: {
      ja: 'レッスン概要 ({duration})',
      bilingual: 'Résumé / レッスン概要 ({duration})'
    },
    summary_sec_vocab: {
      ja: '新しい単語・表現 ({count})',
      bilingual: 'Vocabulaire appris / 新しい単語・表現 ({count})'
    },
    summary_vocab_empty: {
      ja: 'このレッスンから抽出された新しい単語はありません。',
      bilingual: 'Aucun nouveau mot extrait pour cette séance.'
    },
    summary_sec_focus: {
      ja: '今後の課題',
      bilingual: 'Points à travailler / 今後の課題'
    },
    summary_focus_empty: {
      ja: '特に指摘された課題はありません。',
      bilingual: 'Aucun point particulier signalé.'
    },
    summary_sec_next: {
      ja: '次回のおすすめ',
      bilingual: 'Pour la prochaine séance / 次回のおすすめ'
    },
    summary_goto_progress: {
      ja: '📊 学習の記録を見る',
      bilingual: '📊 Voir Ma Progression / 記録を見る'
    },
    summary_ok_btn: {
      ja: '完了',
      bilingual: 'Parfait / 完了'
    },
    toast_session_saved: {
      ja: 'レッスンを長期記憶に保存しました！',
      bilingual: 'Séance sauvegardée dans votre mémoire à long terme !'
    },
    toast_no_turns: {
      ja: 'このセッションにはまだ会話履歴がありません。',
      bilingual: 'Aucun échange enregistré dans cette séance pour le moment.'
    },
    toast_need_key_summary: {
      ja: '振り返りを作成するにはAPIキーの設定が必要です。',
      bilingual: 'Clé API requise pour générer le bilan de séance.'
    },
    toast_need_key: {
      ja: 'まず「設定」でGoogle Gemini APIキーを入力してください。',
      bilingual: 'Veuillez d’abord saisir votre clé API Google Gemini dans les Paramètres.'
    },

    // General Toasts & Module Errors
    toast_settings_saved: {
      ja: '設定を保存しました。',
      bilingual: 'Paramètres enregistrés dans votre navigateur. / 設定を保存しました。'
    },
    toast_usage_reset: {
      ja: '今月のカウンターを0にリセットしました。',
      bilingual: 'Compteur du mois réinitialisé à 0. / 今月のカウンターをリセットしました。'
    },
    toast_exported: {
      ja: '学習記録 (.json) をAPIキーなしで書き出しました。',
      bilingual: 'Progression exportée (.json) sans votre clé API.'
    },
    toast_imported: {
      ja: '学習記録の読み込みが完了しました！',
      bilingual: 'Progression importée avec succès ! / インポート完了しました。'
    },
    toast_import_err: {
      ja: '読み込み中にエラーが発生しました。',
      bilingual: 'Erreur lors de l’importation.'
    },
    toast_cloud_synced: {
      ja: '☁️ クラウドから最新データを同期しました。',
      bilingual: '☁️ Données synchronisées depuis le cloud / クラウドから同期しました'
    },
    toast_cloud_offline: {
      ja: 'オフラインのためクラウド接続を利用できません。',
      bilingual: 'Connexion cloud indisponible hors ligne. / クラウド接続が利用できません。'
    },
    toast_google_err: {
      ja: 'Googleログイン中にエラーが発生しました。',
      bilingual: 'Erreur lors de la connexion Google.'
    },
    toast_logged_out: {
      ja: 'ログアウトしました（ローカルモードは引き続き利用できます）。',
      bilingual: 'Déconnecté. Le mode local reste actif. / ログアウトしました。'
    },
    err_api_key_missing: {
      ja: 'Gemini APIキーが設定されていません。',
      bilingual: 'Clé API Gemini manquante. / Gemini APIキーが設定されていません。'
    },
    err_audioworklet_http: {
      ja: 'AudioWorkletの利用にはHTTPサーバー（localhost または HTTPS / GitHub Pages）が必要です。',
      bilingual: 'AudioWorklet nécessite un serveur HTTP (localhost ou HTTPS / GitHub Pages).'
    },
    err_mic_unsupported: {
      ja: 'このブラウザはマイク入力に対応していません。',
      bilingual: 'Microphone non supporté par ce navigateur. / このブラウザはマイクに対応していません。'
    },
    err_live_ws_connect: {
      ja: 'Gemini Live APIに接続できませんでした。APIキーとモデル名をご確認ください。',
      bilingual: 'Impossible de se connecter à Gemini Live API. Vérifiez votre clé API et le modèle.'
    },
    err_live_ws_closed: {
      ja: '初期化前に接続が閉じられました{reason}',
      bilingual: 'Connexion fermée avant initialisation{reason}'
    },
    err_live_ws_interrupted: {
      ja: 'セッションが中断されました（コード {code}）{reason}',
      bilingual: 'Session interrompue (code {code}){reason}'
    },
    err_live_start: {
      ja: 'Jarvis Liveの開始中にエラーが発生しました。',
      bilingual: 'Erreur lors du démarrage de Jarvis Live.'
    },
    err_live_ws_process: {
      ja: 'WebSocketメッセージ処理エラー',
      bilingual: 'Erreur de traitement WebSocket'
    },
    err_live_api: {
      ja: 'Gemini Live APIからエラーが返されました。',
      bilingual: 'Erreur retournée par Gemini Live API'
    },
    err_invalid_json: {
      ja: '無効なJSONファイルです。',
      bilingual: 'Fichier JSON invalide. / 無効なJSONファイルです。'
    },
    err_invalid_backup: {
      ja: 'バックアップ形式が正しくありません。',
      bilingual: 'Structure de sauvegarde non reconnue. / バックアップ形式が正しくありません。'
    },
    err_empty_transcript: {
      ja: '会話履歴が空です。',
      bilingual: 'La transcription de la séance est vide. / 会話履歴が空です。'
    },
    err_empty_summary_reply: {
      ja: '要約の生成結果が空でした。',
      bilingual: 'Réponse vide du modèle lors de la génération du bilan.'
    },
    err_placement_empty: {
      ja: '診断の会話履歴が空です。',
      bilingual: 'Aucun échange enregistré pour ce test de niveau. / 診断の会話履歴が空です。'
    },
    err_placement_empty_reply: {
      ja: '診断結果の分析が空でした。',
      bilingual: 'Réponse vide reçue lors de l’analyse du test.'
    },
    err_sugg_api_key: {
      ja: '新しいテーマを作成するにはAPIキーが必要です。',
      bilingual: 'Clé API manquante pour générer de nouvelles suggestions.'
    },
    err_sugg_gen: {
      ja: 'テーマ生成エラー ({status})',
      bilingual: 'Erreur génération suggestions ({status})'
    },
    err_firebase_offline: {
      ja: 'Firebaseに接続できません（インターネット接続をご確認ください）。',
      bilingual: 'Firebase indisponible (vérifiez votre connexion internet). / Firebaseに接続できません。'
    },
    err_google_signin: {
      ja: 'Googleログインに失敗しました。',
      bilingual: 'Échec de connexion Google.'
    },
    err_unknown: {
      ja: '不明なエラー',
      bilingual: 'Erreur inconnue'
    },
    err_api_status: {
      ja: 'APIエラー ({status})',
      bilingual: 'Erreur API ({status})'
    }
  };

  function normalizeLang(raw) {
    return raw === 'bilingual' ? 'bilingual' : 'ja';
  }

  function detectInitialLang() {
    try {
      const raw = global.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.uiLang) {
          return normalizeLang(parsed.uiLang);
        }
      }
    } catch (_) {}
    return 'ja';
  }

  let currentLang = detectInitialLang();

  function getLang() {
    return currentLang;
  }

  function isJa() {
    return currentLang === 'ja';
  }

  function t(key, params) {
    const entry = DICT[key];
    let str = entry ? (entry[currentLang] !== undefined ? entry[currentLang] : entry.ja) : key;
    if (params && typeof params === 'object') {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), v === undefined || v === null ? '' : String(v));
      }
    }
    return str;
  }

  function setLang(lang) {
    currentLang = normalizeLang(lang);
    if (global.document && global.document.documentElement) {
      global.document.documentElement.lang = currentLang === 'ja' ? 'ja' : 'fr';
    }
    if (global.document && global.document.body) {
      global.document.body.dataset.uiLang = currentLang;
    }
    if (global.document) {
      global.document.title = t('page_title');
    }
    return currentLang;
  }

  function applyDom(root) {
    const scope = root || global.document;
    if (!scope) return;

    scope.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    scope.querySelectorAll('[data-i18n-html]').forEach((el) => {
      el.innerHTML = t(el.getAttribute('data-i18n-html'));
    });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
  }

  global.JarvisI18n = {
    DICT,
    normalizeLang,
    getLang,
    isJa,
    setLang,
    t,
    applyDom
  };
})(window);
