import AdminBlogEditor from '@/components/blog/admin/AdminBlogEditor'

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <AdminBlogEditor slug={(await params).slug} />
}
