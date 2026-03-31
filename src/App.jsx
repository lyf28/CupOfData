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
} from 'antd';
import {
  SearchOutlined,
  CoffeeOutlined,
  ReloadOutlined,
  LinkOutlined,
} from '@ant-design/icons';

const { Header, Content, Footer } = Layout;
const { Title, Paragraph, Link, Text } = Typography;
const { TextArea } = Input;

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
  const [question, setQuestion] = useState('請推薦一間適合喝奶茶的店');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAnswer, setAiAnswer] = useState('');
  const [aiError, setAiError] = useState('');
  const [aiReferences, setAiReferences] = useState([]);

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

    try {
      const res = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ question }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const message = payload?.answer || payload?.message || `HTTP ${res.status}`;
        throw new Error(message);
      }

      setAiAnswer(payload.answer || '目前沒有推薦結果。');
      setAiReferences(payload.references || []);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : String(error));
      setAiAnswer('');
      setAiReferences([]);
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

          <Card className="ai-card" size="small" title="AI 飲料推薦助手">
            <Paragraph type="secondary" style={{ marginBottom: 12 }}>
              可用自然語言提問店家或飲料偏好。系統只會回答飲料相關問題。
            </Paragraph>
            <Space direction="vertical" size={10} style={{ width: '100%' }}>
              <TextArea
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={3}
                placeholder="例如：最近想喝烏龍奶茶，有推薦哪間嗎？"
              />
              <Space>
                <Button type="primary" onClick={askRecommendation} loading={aiLoading}>
                  送出提問
                </Button>
                <Button onClick={() => setQuestion('')}>清空</Button>
              </Space>
              {aiError ? <Alert type="warning" message={aiError} showIcon /> : null}
              {aiAnswer ? (
                <Card className="ai-answer" bordered>
                  <Text style={{ whiteSpace: 'pre-line' }}>{aiAnswer}</Text>
                </Card>
              ) : null}
              {aiReferences.length ? (
                <List
                  size="small"
                  header={<Text strong>參考文章</Text>}
                  bordered
                  dataSource={aiReferences}
                  renderItem={(item) => (
                    <List.Item>
                      <Link href={item.url} target="_blank">
                        {item.title}
                      </Link>
                    </List.Item>
                  )}
                />
              ) : null}
            </Space>
          </Card>

          <Divider style={{ margin: '16px 0' }} />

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
    </Layout>
  );
}
