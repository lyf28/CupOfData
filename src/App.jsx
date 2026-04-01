import { useEffect, useMemo, useState } from 'react';
import {
  Layout,
  Typography,
  Card,
  Space,
  Input,
  Table,
  Tag,
  Button,
  Statistic,
  Row,
  Col,
  Alert,
  Divider,
  List,
  Tooltip,
} from 'antd';
import {
  SearchOutlined,
  CoffeeOutlined,
  ReloadOutlined,
  LinkOutlined,
  RobotOutlined,
  CloseOutlined,
  GlobalOutlined,
} from '@ant-design/icons';

const { Header, Content, Footer } = Layout;
const { Title, Paragraph, Link, Text } = Typography;

function statusTag(status) {
  if (status === 'hot') return <Tag color="volcano">HOT</Tag>;
  if (status === 'new') return <Tag color="green">NEW</Tag>;
  return <Tag>INFO</Tag>;
}

function getStatus(pushCount) {
  if (pushCount >= 30) return 'hot';
  if (pushCount >= 10) return 'new';
  return 'normal';
}

function mapApiPost(post, index) {
  return {
    key: post.url || `post-${index}`,
    date: post.date,
    title: post.title,
    url: post.url,
    author: post.author,
    score: post.pushCount,
    status: getStatus(post.pushCount),
  };
}

export default function App() {
  const [keyword, setKeyword] = useState('');
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [fetchedAt, setFetchedAt] = useState('');
  const [question, setQuestion] = useState('季緣');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [aiTop3, setAiTop3] = useState([]);
  const [aiArticles, setAiArticles] = useState([]);
  const [aiError, setAiError] = useState('');
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [selectedSources, setSelectedSources] = useState(['ptt']);

  const SOURCE_OPTIONS = [
    { key: 'ptt',   label: 'PTT',   color: 'green' },
    { key: 'dcard', label: 'Dcard', color: 'magenta' },
  ];

  function toggleSource(key) {
    setSelectedSources((prev) =>
      prev.includes(key)
        ? prev.length > 1 ? prev.filter((s) => s !== key) : prev  // 至少保留一個
        : [...prev, key]
    );
  }

  const aiHasResult = aiSummary || aiTop3.length > 0 || aiArticles.length > 0;

  async function loadPosts() {
    setLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/ptt/latest?board=drink&pages=2&limit=40');
      const payload = await res.json().catch(() => null);
      if (!res.ok) {
        const detail = payload?.error || payload?.message || `HTTP ${res.status}`;
        throw new Error(detail);
      }

      const normalized = (payload.posts || []).map(mapApiPost);
      setPosts(normalized);
      setFetchedAt(payload.fetchedAt || '');
    } catch (error) {
      setErrorMessage(`讀取真實資料失敗：${error instanceof Error ? error.message : String(error)}`);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  async function askRecommendation() {
    setAiLoading(true);
    setAiError('');
    setAiSummary('');
    setAiTop3([]);
    setAiArticles([]);

    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ brand: question, sources: selectedSources }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const message = payload?.answer || payload?.message || `HTTP ${res.status}`;
        throw new Error(message);
      }

      setAiSummary(payload.summary || '目前沒有推薦結果。');
      setAiTop3(payload.top3 || []);
      setAiArticles(payload.articles || []);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : String(error));
    } finally {
      setAiLoading(false);
    }
  }

  const filteredPosts = useMemo(() => {
    const text = keyword.trim().toLowerCase();
    if (!text) return posts;
    return posts.filter((post) => post.title.toLowerCase().includes(text));
  }, [keyword, posts]);

  const columns = [
    {
      title: '日期',
      dataIndex: 'date',
      width: 100,
    },
    {
      title: '狀態',
      dataIndex: 'status',
      width: 100,
      render: (value) => statusTag(value),
    },
    {
      title: '標題',
      dataIndex: 'title',
      render: (value, row) => (
        <Space direction="vertical" size={0}>
          <Text strong>{value}</Text>
          <Text type="secondary">作者：{row.author || 'N/A'}</Text>
          <Link href={row.url} target="_blank">
            前往文章 <LinkOutlined />
          </Link>
        </Space>
      ),
    },
    {
      title: '人氣',
      dataIndex: 'score',
      width: 100,
      sorter: (a, b) => a.score - b.score,
    },
  ];

  return (
    <Layout className="page-layout">
      <Header className="hero-header">
        <Space align="center" size={12}>
          <div className="brand-mark">
            <CoffeeOutlined />
          </div>
          <div>
            <Text className="brand-title">CupOfData</Text>
            <Text className="brand-subtitle">PTT drink 即時資料</Text>
          </div>
        </Space>
      </Header>

      <Content className="page-content">
        <Card className="hero-card" bordered={false}>

          <Title level={2} className="hero-title">CupOfData</Title>
          <Paragraph>
            Coffee, Tea, or Me?<br />
          </Paragraph>

          <Row gutter={[14, 14]}>
            <Col xs={24} md={8}>
              <Card className="metric-card" size="small">
                <Statistic title="顯示筆數" value={filteredPosts.length} />
              </Card>
            </Col>
            <Col xs={24} md={8}>
              <Card className="metric-card" size="small">
                <Statistic
                  title="最高人氣"
                  value={Math.max(...filteredPosts.map((item) => item.score), 0)}
                />
              </Card>
            </Col>
            <Col xs={24} md={8}>
              <Card className="metric-card" size="small">
                <Statistic title="更新時間" value={fetchedAt ? new Date(fetchedAt).toLocaleTimeString() : '--:--:--'} />
              </Card>
            </Col>
          </Row>

          <Space className="toolbar" wrap>
            <Input
              allowClear
              size="large"
              placeholder="搜尋標題關鍵字"
              prefix={<SearchOutlined />}
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              style={{ width: 280 }}
            />
            <Button icon={<ReloadOutlined />} size="large" onClick={() => setKeyword('')}>
              重設篩選
            </Button>
            <Button type="primary" icon={<ReloadOutlined />} size="large" onClick={loadPosts} loading={loading}>
              重新抓取
            </Button>
          </Space>

          <Divider style={{ margin: '12px 0 16px' }} />

          {errorMessage ? <Alert type="error" message={errorMessage} showIcon style={{ marginBottom: 16 }} /> : null}

          <Table
            rowKey="key"
            columns={columns}
            dataSource={filteredPosts}
            pagination={{ pageSize: 6 }}
            bordered
            loading={loading}
          />
        </Card>
      </Content>

      <Footer className="page-footer">CupOfData x Ant Design UI</Footer>

      {/* AI 浮動按鈕 */}
      <Tooltip title={aiDrawerOpen ? '' : 'AI 品牌推薦'} placement="left">
        <button
          className={`ai-fab${aiHasResult ? ' ai-fab--active' : ''}${aiDrawerOpen ? ' ai-fab--open' : ''}`}
          onClick={() => setAiDrawerOpen((v) => !v)}
        >
          {aiDrawerOpen ? <CloseOutlined /> : <RobotOutlined />}
        </button>
      </Tooltip>

      {/* AI 推薦浮動視窗（無遠罩，背景可互動） */}
      <div className={`ai-float-panel${aiDrawerOpen ? ' ai-float-panel--open' : ''}`}>
        <div className="ai-float-header">
          <span className="ai-float-title">AI 品牌飲料推薦</span>
          <button className="ai-float-close" onClick={() => setAiDrawerOpen(false)}>
            <CloseOutlined />
          </button>
        </div>
        <div className="ai-float-body">
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            <Text type="secondary" style={{ fontSize: 13 }}>
              輸入手搖品牌名稱，AI 會跨平台分析近期討論，告訴你推薦點什麼。
            </Text>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <GlobalOutlined style={{ color: 'var(--ink-500)', marginTop: 3 }} />
              {SOURCE_OPTIONS.map((s) => (
                <Tag.CheckableTag
                  key={s.key}
                  checked={selectedSources.includes(s.key)}
                  onChange={() => toggleSource(s.key)}
                  style={{ cursor: 'pointer', fontSize: 13 }}
                >
                  {s.label}
                </Tag.CheckableTag>
              ))}
            </div>
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="例如：季緣、茶湯會、50嵐、迷客夏"
              allowClear
              size="large"
              onPressEnter={askRecommendation}
            />
            <Space>
              <Button type="primary" onClick={askRecommendation} loading={aiLoading}>
                查詢推薦
              </Button>
              <Button onClick={() => { setQuestion(''); setAiSummary(''); setAiTop3([]); setAiArticles([]); setAiError(''); }}>
                清空
              </Button>
            </Space>
            {aiError ? <Alert type="warning" message={aiError} showIcon /> : null}
            {aiSummary ? (
              <Card className="ai-answer" bordered size="small">
                <Text style={{ whiteSpace: 'pre-line' }}>{aiSummary}</Text>
              </Card>
            ) : null}
            {aiTop3.length ? (
              <List
                size="small"
                header={<Text strong>Top 3 飲品</Text>}
                bordered
                dataSource={aiTop3}
                renderItem={(item) => (
                  <List.Item>
                    <Text>{item.drink}</Text>
                    <Tag color="blue" style={{ marginLeft: 8 }}>{item.count} 次提及</Tag>
                  </List.Item>
                )}
              />
            ) : null}
            {aiArticles.length ? (
              <List
                size="small"
                header={<Text strong>命中文章（{aiArticles.length} 篇）</Text>}
                bordered
                dataSource={aiArticles}
                renderItem={(item) => (
                  <List.Item>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <Tag
                        color={SOURCE_OPTIONS.find((s) => s.label === item.source)?.color || 'default'}
                        style={{ marginBottom: 2, fontSize: 11 }}
                      >
                        {item.source || 'PTT'}
                      </Tag>
                      <Link href={item.url} target="_blank" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {item.title}
                      </Link>
                    </div>
                  </List.Item>
                )}
              />
            ) : null}
          </Space>
        </div>
      </div>
    </Layout>
  );
}
