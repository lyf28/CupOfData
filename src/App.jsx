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
} from 'antd';
import {
  SearchOutlined,
  CoffeeOutlined,
  ReloadOutlined,
  LinkOutlined,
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

  async function loadPosts() {
    setLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/ptt/latest?board=drink&pages=2&limit=40');
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const payload = await res.json();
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
    </Layout>
  );
}
